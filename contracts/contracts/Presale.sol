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

/// @title Anubis 预售（通道 A：合约直付 USDT）
/// @notice 通道 B（余额扣款）在后端；本合约只做链上直付 + 事件供 Indexer
/// @dev UUPS 可升级。用 ReentrancyGuardTransient（无 constructor，兼容代理）。
contract Presale is
    Initializable,
    OwnableUpgradeable,
    UUPSUpgradeable,
    ReentrancyGuardTransient,
    EIP712Upgradeable
{
    using SafeERC20 for IERC20;

    // tier: 1=金 2=银 3=铜 4=创世
    bytes32 public constant BUY_TYPEHASH = keccak256(
        "BuyPermit(address user,uint8 tier,uint256 amount,address referrer,uint256 nonce,uint256 deadline)"
    );

    IERC20 public usdt;
    address public treasury;
    address public signer;

    /// @notice 当前开放档：0=关闭，1–4
    uint8 public openTier;

    uint256 public genesisCap;
    uint256 public seatTaken;
    uint256 public nextOrderId;

    mapping(uint8 => uint256) public tierPrice; // 1..4
    mapping(address => uint256) public nonces;
    mapping(address => uint256) public personalPresale; // USDT 累计认购
    mapping(address => uint8) public userTier; // 最近成功档；创世后保持 4
    mapping(address => bool) public isGenesis;
    mapping(address => address) public referrerOf;

    event Bought(
        uint256 indexed orderId,
        address indexed user,
        uint8 tier,
        uint256 amount,
        address referrer,
        bool genesis
    );
    event OpenTierSet(uint8 tier);
    event SignerSet(address signer);
    event TreasurySet(address treasury);
    event UsdtSet(address usdt);
    event GenesisCapSet(uint256 cap);
    event TierPriceSet(uint8 tier, uint256 price);

    error Closed();
    error BadTier();
    error BadAmount();
    error Expired();
    error BadSigner();
    error AlreadyGenesis();
    error NoSeat();
    error ZeroAddress();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address usdt_,
        address treasury_,
        address signer_,
        address owner_
    ) external initializer {
        if (usdt_ == address(0) || treasury_ == address(0) || signer_ == address(0) || owner_ == address(0)) {
            revert ZeroAddress();
        }

        __Ownable_init(owner_);
        __EIP712_init("AnubisDApp", "1");

        usdt = IERC20(usdt_);
        treasury = treasury_;
        signer = signer_;

        genesisCap = 100;
        nextOrderId = 1;

        // 默认价（18 decimals）
        tierPrice[1] = 500 ether;
        tierPrice[2] = 800 ether;
        tierPrice[3] = 1000 ether;
        tierPrice[4] = 10000 ether;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    // ───────── admin ─────────

    function setOpenTier(uint8 tier) external onlyOwner {
        if (tier > 4) revert BadTier();
        openTier = tier;
        emit OpenTierSet(tier);
    }

    function setSigner(address s) external onlyOwner {
        if (s == address(0)) revert ZeroAddress();
        signer = s;
        emit SignerSet(s);
    }

    function setTreasury(address t) external onlyOwner {
        if (t == address(0)) revert ZeroAddress();
        treasury = t;
        emit TreasurySet(t);
    }

    /// @notice 测试 MockUSDT → 生产 …7955
    function setUsdt(address usdt_) external onlyOwner {
        if (usdt_ == address(0)) revert ZeroAddress();
        usdt = IERC20(usdt_);
        emit UsdtSet(usdt_);
    }

    function setGenesisCap(uint256 cap) external onlyOwner {
        genesisCap = cap;
        emit GenesisCapSet(cap);
    }

    function setTierPrice(uint8 tier, uint256 price) external onlyOwner {
        if (tier < 1 || tier > 4) revert BadTier();
        tierPrice[tier] = price;
        emit TierPriceSet(tier, price);
    }

    // ───────── buy ─────────

    /// @notice 通道 A：用户授权 USDT 后直付购买
    /// @dev 创世资格（白名单 / ≥6万 / 直推有效数）全部由后端签前校验；链上只验签 + 席位/价/开放档
    function buyOnChain(
        uint8 tier,
        uint256 amount,
        address referrer,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant {
        if (openTier == 0 || openTier != tier) revert Closed();
        if (tier < 1 || tier > 4) revert BadTier();
        if (amount != tierPrice[tier]) revert BadAmount();
        if (block.timestamp > deadline) revert Expired();
        if (nonce != nonces[msg.sender]) revert BadSigner();

        bytes32 structHash = keccak256(
            abi.encode(BUY_TYPEHASH, msg.sender, tier, amount, referrer, nonce, deadline)
        );
        address recovered = ECDSA.recover(_hashTypedDataV4(structHash), signature);
        if (recovered != signer) revert BadSigner();

        nonces[msg.sender] = nonce + 1;

        // 绑定推荐人（首次，不可改；不可自推）
        if (referrerOf[msg.sender] == address(0) && referrer != address(0) && referrer != msg.sender) {
            referrerOf[msg.sender] = referrer;
        }

        bool becameGenesis;
        if (tier == 4) {
            if (isGenesis[msg.sender]) revert AlreadyGenesis();
            if (seatTaken >= genesisCap) revert NoSeat();
            isGenesis[msg.sender] = true;
            seatTaken += 1;
            becameGenesis = true;
            userTier[msg.sender] = 4;
        } else {
            if (!isGenesis[msg.sender]) {
                userTier[msg.sender] = tier;
            }
        }

        personalPresale[msg.sender] += amount;
        usdt.safeTransferFrom(msg.sender, treasury, amount);

        uint256 orderId = nextOrderId++;
        emit Bought(
            orderId,
            msg.sender,
            tier,
            amount,
            referrerOf[msg.sender],
            becameGenesis
        );
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
