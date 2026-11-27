import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { deployUupsProxy } from './001_deploy_utils';
import { loadAnubisConfig } from './002_config';

/**
 * Step 4 —— Deposit（UUPS）BNB 正式入金
 * initialize(signer, marketMaker, insurance, ops, owner)
 */
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployments } = hre;
  const cfg = await loadAnubisConfig(hre);

  console.log('\n========================================');
  console.log('Step 4: Deposit (UUPS)');
  console.log('========================================\n');

  const existing = await deployments.getOrNull('Deposit');
  if (existing && !process.env.FORCE_DEPLOY) {
    console.log(`⏭  Deposit 已存在: ${existing.address}`);
    return;
  }

  const { proxy, implementation } = await deployUupsProxy(
    hre,
    'Deposit',
    [cfg.signer, cfg.marketMaker, cfg.insurance, cfg.ops, cfg.owner],
    'Deposit'
  );

  console.log('\n✅ Deposit deployed!');
  console.log(`   proxy: ${proxy}`);
  console.log(`   impl:  ${implementation}`);
};

func.tags = ['Anubis', 'Deposit'];
export default func;
