// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {EIP712Upgradeable} from "@openzeppelin/contracts-upgradeable/utils/cryptography/EIP712Upgradeable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title Anubis 正式入金（BNB）+ 分账 50/45/5
/// @dev UUPS 可升级。用 ReentrancyGuardTransient（无 constructor，兼容代理）。
contract Deposit is
    Initializable,
    OwnableUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardTransient,
    EIP712Upgradeable
{
    bytes32 public constant DEPOSIT_TYPEHASH = keccak256(
        "DepositPermit(address user,uint256 bnbAmount,address referrer,uint256 nonce,uint256 deadline)"
    );

    address public signer;
    address public marketMaker; // 50%
    address public insurance; // 45%
    address public ops; // 5%

    uint256 public minBnb;
    uint256 public maxBnb;
    bool public open;

    uint256 public nextOrderId;
    mapping(address => uint256) public nonces;
    mapping(address => address) public referrerOf;
    mapping(address => uint256) public totalDeposited;

    event Deposited(
        uint256 indexed orderId,
        address indexed user,
        uint256 amount,
        address referrer,
        uint256 toMarket,
        uint256 toInsurance,
        uint256 toOps
    );
    event ConfigUpdated();
    event OpenSet(bool open);

    error Closed();
    error BadAmount();
    error Expired();
    error BadSigner();
    error ZeroAddress();
    error TransferFailed();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address signer_,
        address marketMaker_,
        address insurance_,
        address ops_,
        address owner_
    ) external initializer {
        if (
            signer_ == address(0) || marketMaker_ == address(0) || insurance_ == address(0)
                || ops_ == address(0) || owner_ == address(0)
        ) {
            revert ZeroAddress();
        }

        __Ownable_init(owner_);
        __EIP712_init("AnubisDApp", "1");

        signer = signer_;
        marketMaker = marketMaker_;
        insurance = insurance_;
        ops = ops_;

        minBnb = 0.15 ether;
        maxBnb = 15 ether;
        open = true;
        nextOrderId = 1;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    function setOpen(bool v) external onlyOwner {
        open = v;
        emit OpenSet(v);
    }

    function setSigner(address s) external onlyOwner {
        if (s == address(0)) revert ZeroAddress();
        signer = s;
        emit ConfigUpdated();
    }

    function setSplit(address mm, address ins, address o) external onlyOwner {
        if (mm == address(0) || ins == address(0) || o == address(0)) revert ZeroAddress();
        marketMaker = mm;
        insurance = ins;
        ops = o;
        emit ConfigUpdated();
    }

    function setLimits(uint256 min_, uint256 max_) external onlyOwner {
        minBnb = min_;
        maxBnb = max_;
        emit ConfigUpdated();
    }

    /// @notice 正式入金 / 复投均可走此入口（金额门槛与签名由后端控）
    function depositBNB(
        address referrer,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external payable nonReentrant {
        if (!open) revert Closed();
        if (msg.value < minBnb || msg.value > maxBnb) revert BadAmount();
        if (block.timestamp > deadline) revert Expired();
        if (nonce != nonces[msg.sender]) revert BadSigner();

        bytes32 structHash = keccak256(
            abi.encode(DEPOSIT_TYPEHASH, msg.sender, msg.value, referrer, nonce, deadline)
        );
        address recovered = ECDSA.recover(_hashTypedDataV4(structHash), signature);
        if (recovered != signer) revert BadSigner();

        nonces[msg.sender] = nonce + 1;

        if (referrerOf[msg.sender] == address(0) && referrer != address(0) && referrer != msg.sender) {
            referrerOf[msg.sender] = referrer;
        }

        uint256 toMarket = (msg.value * 50) / 100;
        uint256 toInsurance = (msg.value * 45) / 100;
        uint256 toOps = msg.value - toMarket - toInsurance;

        _send(marketMaker, toMarket);
        _send(insurance, toInsurance);
        _send(ops, toOps);

        totalDeposited[msg.sender] += msg.value;
        uint256 orderId = nextOrderId++;

        emit Deposited(
            orderId,
            msg.sender,
            msg.value,
            referrerOf[msg.sender],
            toMarket,
            toInsurance,
            toOps
        );
    }

    function _send(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
