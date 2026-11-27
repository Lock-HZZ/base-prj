import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { deployUupsProxy } from './001_deploy_utils';
import { loadAnubisConfig, resolveToken } from './002_config';

/**
 * Step 2 —— Presale（UUPS）
 * initialize(usdt, treasury, signer, owner)
 */
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployments } = hre;
  const cfg = await loadAnubisConfig(hre);

  console.log('\n========================================');
  console.log('Step 2: Presale (UUPS)');
  console.log('========================================\n');

  const existing = await deployments.getOrNull('Presale');
  if (existing && !process.env.FORCE_DEPLOY) {
    console.log(`⏭  Presale 已存在: ${existing.address}`);
    return;
  }

  const usdt = await resolveToken(hre, 'usdt', cfg.usdt);
  const { proxy, implementation } = await deployUupsProxy(
    hre,
    'Presale',
    [usdt, cfg.treasury, cfg.signer, cfg.owner],
    'Presale'
  );

  console.log('\n✅ Presale deployed!');
  console.log(`   proxy: ${proxy}`);
  console.log(`   impl:  ${implementation}`);
  console.log(`   usdt:  ${usdt}`);
};

func.tags = ['Anubis', 'Presale'];
func.dependencies = ['Tokens'];
export default func;
