// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

/// @title USDT 上分入口（扫事件入 usdt_balance）
/// @notice 用户转 USDT 进本合约 → emit ToppedUp；Indexer 幂等加余额；资金进 treasury
/// @dev UUPS 可升级。用 ReentrancyGuardTransient（无 constructor，兼容代理）。
contract UsdtTopUp is Initializable, OwnableUpgradeable, UUPSUpgradeable, ReentrancyGuardTransient {
    using SafeERC20 for IERC20;

    IERC20 public usdt;
    address public treasury;

    event ToppedUp(address indexed user, uint256 amount, uint256 indexed tipId);
    event TreasurySet(address treasury);
    event UsdtSet(address usdt);

    uint256 public nextTipId;

    error ZeroAddress();
    error BadAmount();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address usdt_, address treasury_, address owner_) external initializer {
        if (usdt_ == address(0) || treasury_ == address(0) || owner_ == address(0)) {
            revert ZeroAddress();
        }

        __Ownable_init(owner_);

        usdt = IERC20(usdt_);
        treasury = treasury_;
        nextTipId = 1;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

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

    function topUp(uint256 amount) external nonReentrant {
        if (amount == 0) revert BadAmount();
        usdt.safeTransferFrom(msg.sender, treasury, amount);
        uint256 tipId = nextTipId++;
        emit ToppedUp(msg.sender, amount, tipId);
    }
}
