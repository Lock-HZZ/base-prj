// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {EIP712Upgradeable} from "@openzeppelin/contracts-upgradeable/utils/cryptography/EIP712Upgradeable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// @title Anubis OFT 提现（仅上链出金；claim 到余额在后端）
/// @dev 扣 20% 税进 taxWallet；「最近创世」归属由后端记账，不在本合约分发
/// @dev UUPS 可升级。用 ReentrancyGuardTransient（无 constructor，兼容代理）。
contract Withdraw is
    Initializable,
    OwnableUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardTransient,
    EIP712Upgradeable
{
    using SafeERC20 for IERC20;

    bytes32 public constant WITHDRAW_TYPEHASH = keccak256(
        "WithdrawPermit(address user,uint256 amount,uint256 nonce,uint256 deadline)"
    );

    IERC20 public oft;
    address public signer;
    address public taxWallet;

    /// @notice 提现税率，默认 2000 = 20%
    uint16 public taxBps;
    uint16 public constant BPS = 10_000;

    mapping(address => uint256) public nonces;

    event Withdrawn(
        address indexed user,
        uint256 amount,
        uint256 net,
        uint256 tax,
        uint256 nonce
    );
    event TaxWalletSet(address wallet);
    event SignerSet(address signer);
    event TaxBpsSet(uint16 bps);
    event OftSet(address oft);

    error Expired();
    error BadSigner();
    error BadAmount();
    error ZeroAddress();
    error BadBps();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address oft_,
        address signer_,
        address taxWallet_,
        address owner_
    ) external initializer {
        if (
            oft_ == address(0) || signer_ == address(0) || taxWallet_ == address(0)
                || owner_ == address(0)
        ) {
            revert ZeroAddress();
        }

        __Ownable_init(owner_);
        __EIP712_init("AnubisDApp", "1");

        oft = IERC20(oft_);
        signer = signer_;
        taxWallet = taxWallet_;
        taxBps = 2000;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    function setSigner(address s) external onlyOwner {
        if (s == address(0)) revert ZeroAddress();
        signer = s;
        emit SignerSet(s);
    }

    function setTaxWallet(address w) external onlyOwner {
        if (w == address(0)) revert ZeroAddress();
        taxWallet = w;
        emit TaxWalletSet(w);
    }

    function setTaxBps(uint16 bps) external onlyOwner {
        if (bps > BPS) revert BadBps();
        taxBps = bps;
        emit TaxBpsSet(bps);
    }

    /// @notice 测试切 MockOFT / 生产切正式 OFT
    function setOft(address oft_) external onlyOwner {
        if (oft_ == address(0)) revert ZeroAddress();
        oft = IERC20(oft_);
        emit OftSet(oft_);
    }

    /// @notice 后端已扣 oft_balance 后签名；合约从自身余额打 net 给用户、tax 给 taxWallet
    function withdraw(
        uint256 amount,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant {
        if (amount == 0) revert BadAmount();
        if (block.timestamp > deadline) revert Expired();
        if (nonce != nonces[msg.sender]) revert BadSigner();

        bytes32 structHash =
            keccak256(abi.encode(WITHDRAW_TYPEHASH, msg.sender, amount, nonce, deadline));
        address recovered = ECDSA.recover(_hashTypedDataV4(structHash), signature);
        if (recovered != signer) revert BadSigner();

        nonces[msg.sender] = nonce + 1;

        uint256 tax = (amount * taxBps) / BPS;
        uint256 net = amount - tax;

        if (tax > 0) {
            oft.safeTransfer(taxWallet, tax);
        }
        oft.safeTransfer(msg.sender, net);

        emit Withdrawn(msg.sender, amount, net, tax, nonce);
    }

    /// @notice Owner 可抽回误转入的代币（运维）
    function rescue(address token, address to, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(to, amount);
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
