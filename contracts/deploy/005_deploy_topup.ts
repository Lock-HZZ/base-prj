import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { deployUupsProxy } from './001_deploy_utils';
import { loadAnubisConfig, resolveToken } from './002_config';

/**
 * Step 3 —— UsdtTopUp（UUPS）
 * initialize(usdt, treasury, owner)
 */
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployments } = hre;
  const cfg = await loadAnubisConfig(hre);

  console.log('\n========================================');
  console.log('Step 3: UsdtTopUp (UUPS)');
  console.log('========================================\n');

  const existing = await deployments.getOrNull('UsdtTopUp');
  if (existing && !process.env.FORCE_DEPLOY) {
    console.log(`⏭  UsdtTopUp 已存在: ${existing.address}`);
    return;
  }

  const usdt = await resolveToken(hre, 'usdt', cfg.usdt);
  const { proxy, implementation } = await deployUupsProxy(
    hre,
    'UsdtTopUp',
    [usdt, cfg.treasury, cfg.owner],
    'UsdtTopUp'
  );

  console.log('\n✅ UsdtTopUp deployed!');
  console.log(`   proxy: ${proxy}`);
  console.log(`   impl:  ${implementation}`);
};

func.tags = ['Anubis', 'TopUp'];
func.dependencies = ['Tokens'];
export default func;
