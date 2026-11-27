import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { ethers } from 'hardhat';
import * as fs from 'fs';
import * as path from 'path';
import { loadAnubisConfig, resolveToken } from './002_config';

/**
 * Step 6 —— 部署后初始化：
 * - 可选 setOpenTier
 * - test：mint MockUSDT → deployer；mint MockOFT → Withdraw
 * - 落盘 anubis.json
 */
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployments, getNamedAccounts } = hre;
  const { deployer } = await getNamedAccounts();
  const cfg = await loadAnubisConfig(hre);
  const [signer] = await ethers.getSigners();

  console.log('\n========================================');
  console.log('Step 6: Post-deploy setup');
  console.log('========================================\n');

  const presaleDep = await deployments.get('Presale');
  const topUpDep = await deployments.get('UsdtTopUp');
  const depositDep = await deployments.get('Deposit');
  const withdrawDep = await deployments.get('Withdraw');
  const usdt = await resolveToken(hre, 'usdt', cfg.usdt);
  const oft = await resolveToken(hre, 'oft', cfg.oft);

  if (cfg.openTier > 0) {
    const presale = await ethers.getContractAt('Presale', presaleDep.address, signer);
    const current = await (presale as any).openTier();
    if (Number(current) !== cfg.openTier) {
      try {
        const tx = await (presale as any).setOpenTier(cfg.openTier);
        await tx.wait();
        console.log(`✅ Presale.openTier = ${cfg.openTier}`);
      } catch (e: any) {
        console.warn(`⚠️  setOpenTier 失败（需 owner 执行）: ${e?.shortMessage || e?.message || e}`);
      }
    } else {
      console.log(`⏭  openTier 已是 ${cfg.openTier}`);
    }
  } else {
    console.log('⏭  openTier=0，保持关闭（部署后由 owner 开放）');
  }

  const isMockUsdt = !cfg.usdt;
  const isMockOft = !cfg.oft;

  if (cfg.mode === 'test' && isMockUsdt) {
    const mock = await ethers.getContractAt('MockUSDT', usdt, signer);
    const amount = ethers.parseEther(cfg.mintUsdtAmount || '0');
    if (amount > 0n) {
      const tx = await (mock as any).mint(deployer, amount);
      await tx.wait();
      console.log(`✅ mint MockUSDT ${cfg.mintUsdtAmount} → deployer ${deployer}`);
    }
  }

  if (cfg.mode === 'test' && isMockOft) {
    const mock = await ethers.getContractAt('MockOFT', oft, signer);
    const amount = ethers.parseEther(cfg.mintOftToWithdraw || '0');
    if (amount > 0n) {
      const tx = await (mock as any).mint(withdrawDep.address, amount);
      await tx.wait();
      console.log(`✅ mint MockOFT ${cfg.mintOftToWithdraw} → Withdraw ${withdrawDep.address}`);
    }
  }

  console.log('\n──────── 部署汇总 ────────');
  console.log(`  mode:       ${cfg.mode}`);
  console.log(`  network:    ${hre.network.name} (chainId=${hre.network.config.chainId})`);
  console.log(`  USDT:       ${usdt}${isMockUsdt ? ' (Mock)' : ''}`);
  console.log(`  OFT:        ${oft}${isMockOft ? ' (Mock)' : ''}`);
  console.log(`  Presale:    ${presaleDep.address}`);
  console.log(`  UsdtTopUp:  ${topUpDep.address}`);
  console.log(`  Deposit:    ${depositDep.address}`);
  console.log(`  Withdraw:   ${withdrawDep.address}`);
  console.log(`  signer:     ${cfg.signer}`);
  console.log(`  owner:      ${cfg.owner}`);
  console.log(`  treasury:   ${cfg.treasury}`);
  console.log(`  taxWallet:  ${cfg.taxWallet}`);
  console.log('─────────────────────────\n');

  const outDir = path.join(__dirname, '..', 'deployments', hre.network.name);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  const summary = {
    mode: cfg.mode,
    network: hre.network.name,
    chainId: hre.network.config.chainId,
    usdt,
    oft,
    Presale: presaleDep.address,
    UsdtTopUp: topUpDep.address,
    Deposit: depositDep.address,
    Withdraw: withdrawDep.address,
    signer: cfg.signer,
    owner: cfg.owner,
    treasury: cfg.treasury,
    taxWallet: cfg.taxWallet,
    marketMaker: cfg.marketMaker,
    insurance: cfg.insurance,
    ops: cfg.ops,
    deployedAt: new Date().toISOString(),
  };
  const outPath = path.join(outDir, 'anubis.json');
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
  console.log(`📄 地址已写入: ${outPath}`);
};

func.tags = ['Anubis', 'Setup'];
func.dependencies = ['Presale', 'TopUp', 'Deposit', 'Withdraw'];
export default func;
