import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { deployUupsProxy } from './001_deploy_utils';
import { loadAnubisConfig, resolveToken } from './002_config';

/**
 * Step 5 —— Withdraw（UUPS）OFT 提现
 * initialize(oft, signer, taxWallet, owner)
 */
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployments } = hre;
  const cfg = await loadAnubisConfig(hre);

  console.log('\n========================================');
  console.log('Step 5: Withdraw (UUPS)');
  console.log('========================================\n');

  const existing = await deployments.getOrNull('Withdraw');
  if (existing && !process.env.FORCE_DEPLOY) {
    console.log(`⏭  Withdraw 已存在: ${existing.address}`);
    return;
  }

  const oft = await resolveToken(hre, 'oft', cfg.oft);
  const { proxy, implementation } = await deployUupsProxy(
    hre,
    'Withdraw',
    [oft, cfg.signer, cfg.taxWallet, cfg.owner],
    'Withdraw'
  );

  console.log('\n✅ Withdraw deployed!');
  console.log(`   proxy: ${proxy}`);
  console.log(`   impl:  ${implementation}`);
  console.log(`   oft:   ${oft}`);
};

func.tags = ['Anubis', 'Withdraw'];
func.dependencies = ['Tokens'];
export default func;
