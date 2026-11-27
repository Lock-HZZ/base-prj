import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { ethers } from 'hardhat';
import { deployContract } from './001_deploy_utils';
import { getAnubisConfig } from './002_config';

/**
 * Step 1 —— MockUSDT / MockOFT（测试环境自部署；已配正式地址则跳过）
 */
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployments, getNamedAccounts } = hre;
  const { deployer } = await getNamedAccounts();
  const cfg = getAnubisConfig(deployer);

  console.log('\n========================================');
  console.log('Step 1: Tokens (MockUSDT / MockOFT)');
  console.log(`  mode=${cfg.mode}  deployer=${deployer}`);
  console.log('========================================\n');

  if (cfg.usdt) {
    console.log(`⏭  跳过 MockUSDT，使用配置地址: ${cfg.usdt}`);
  } else {
    const existing = await deployments.getOrNull('MockUSDT');
    if (existing && !process.env.FORCE_DEPLOY) {
      console.log(`⏭  MockUSDT 已存在: ${existing.address}`);
    } else {
      const r = await deployContract(hre, 'MockUSDT', [deployer]);
      console.log(`✅ MockUSDT: ${r.address}`);
    }
  }

  if (cfg.oft) {
    console.log(`⏭  跳过 MockOFT，使用配置地址: ${cfg.oft}`);
  } else {
    const existing = await deployments.getOrNull('MockOFT');
    if (existing && !process.env.FORCE_DEPLOY) {
      console.log(`⏭  MockOFT 已存在: ${existing.address}`);
    } else {
      const r = await deployContract(hre, 'MockOFT', [deployer]);
      console.log(`✅ MockOFT: ${r.address}`);
    }
  }

  const usdtAddr = cfg.usdt || (await deployments.get('MockUSDT')).address;
  const oftAddr = cfg.oft || (await deployments.get('MockOFT')).address;

  const erc20Abi = [
    'function symbol() view returns (string)',
    'function decimals() view returns (uint8)',
  ];
  try {
    const u = await ethers.getContractAt(erc20Abi, usdtAddr);
    const o = await ethers.getContractAt(erc20Abi, oftAddr);
    console.log(`\n   USDT → ${usdtAddr} (${await u.symbol()}, ${await u.decimals()} dec)`);
    console.log(`   OFT  → ${oftAddr} (${await o.symbol()}, ${await o.decimals()} dec)`);
  } catch {
    console.log(`\n   USDT → ${usdtAddr}`);
    console.log(`   OFT  → ${oftAddr}`);
  }
};

func.tags = ['Anubis', 'Tokens'];
export default func;
