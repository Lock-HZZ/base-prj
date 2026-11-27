import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';
import { ethers, upgrades } from 'hardhat';
import { ContractFactory } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * 部署普通（非代理）合约，走 hardhat-deploy，自动落盘 deployments/<name>.json
 */
export const deployContract = async (
  hre: HardhatRuntimeEnvironment,
  contractName: string,
  args: any[] = [],
  waitConfirmations: number = 1,
  overrides: any = {}
) => {
  const { deployments, getNamedAccounts } = hre;
  const { deploy } = deployments;
  const { deployer } = await getNamedAccounts();

  console.log(`Deploying ${contractName}...`);

  const result = await deploy(contractName, {
    from: deployer,
    args: args,
    log: true,
    waitConfirmations,
    ...overrides
  });

  console.log(`${contractName} deployed at: ${result.address}`);

  // 导出 solc 标准输入，便于浏览器开源验证
  exportSolcInput(contractName);

  return result;
};

/**
 * 部署 UUPS 可升级合约（代理 + 实现），并保存为 hardhat-deploy 的 deployment 记录，
 * 使后续脚本可通过 deployments.get(saveAs) 读取代理地址。
 *
 * @returns { proxy, implementation }
 */
export const deployUupsProxy = async (
  hre: HardhatRuntimeEnvironment,
  contractName: string,
  initializerArgs: any[],
  saveAs?: string
): Promise<{ proxy: string; implementation: string }> => {
  const { deployments } = hre;
  const name = saveAs || contractName;

  console.log(`Deploying ${contractName} (UUPS proxy)...`);
  const factory = (await ethers.getContractFactory(contractName)) as unknown as ContractFactory;

  const instance = await upgrades.deployProxy(factory, initializerArgs, {
    kind: 'uups',
    initializer: 'initialize',
  });

  // 捕获部署回执（仅新部署时存在）
  let receipt: any = undefined;
  const tx = instance.deploymentTransaction();
  if (tx) {
    const txReceipt = await tx.wait();
    if (txReceipt) {
      receipt = {
        transactionHash: txReceipt.hash,
        transactionIndex: txReceipt.index,
        blockHash: txReceipt.blockHash,
        blockNumber: txReceipt.blockNumber,
        gasUsed: txReceipt.gasUsed,
        from: tx.from,
        cumulativeGasUsed: txReceipt.gasUsed,
      };
    }
  }

  await instance.waitForDeployment();
  const proxy = await instance.getAddress();
  const implementation = await upgrades.erc1967.getImplementationAddress(proxy);

  console.log(`   Proxy:          ${proxy}`);
  console.log(`   Implementation: ${implementation}`);

  // 落盘为 hardhat-deploy deployment（地址指向代理）
  const artifact = await deployments.getArtifact(contractName);
  await deployments.save(name, {
    abi: artifact.abi,
    address: proxy,
    receipt,
    bytecode: artifact.bytecode,
    deployedBytecode: artifact.deployedBytecode,
    implementation,
  });

  // 导出 solc 标准输入，便于源码验证
  exportSolcInput(contractName);

  return { proxy, implementation };
};

/** 从 build-info 中提取包含目标合约的 solc 标准输入，供 bscscan 验证使用 */
export function exportSolcInput(contractName: string) {
  try {
    const buildInfoDir = path.join(__dirname, '..', 'artifacts', 'build-info');
    const outputDir = path.join(__dirname, '..', 'deployments', 'solcInputs');
    const sourceKey = `contracts/${contractName}.sol`;

    if (!fs.existsSync(buildInfoDir)) {
      console.warn('   ⚠️  build-info 目录不存在，跳过 solcInputs 导出。');
      return;
    }

    const files = fs.readdirSync(buildInfoDir).filter((f) => f.endsWith('.json'));
    let chosen: any | null = null;
    for (const file of files) {
      const raw = fs.readFileSync(path.join(buildInfoDir, file), 'utf8');
      try {
        const json = JSON.parse(raw);
        if (json.input && json.input.sources && json.input.sources[sourceKey]) {
          chosen = json.input;
          break;
        }
      } catch {
        // ignore parse error
      }
    }

    if (!chosen) {
      console.warn('   ⚠️  未找到匹配的 build-info，跳过 solcInputs 导出。');
      return;
    }

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    const outPath = path.join(outputDir, `${contractName}.json`);
    fs.writeFileSync(outPath, JSON.stringify(chosen, null, 2));
    console.log(`   🧾 Solc input exported to: ${outPath}`);
  } catch (e) {
    console.warn('   ⚠️  导出 solcInputs 失败:', e);
  }
}

// 本文件仅提供工具函数，不作为独立部署步骤。
const func: DeployFunction = async function (_hre: HardhatRuntimeEnvironment) {};
func.tags = ['utils'];
func.skip = async () => true;

export default func;
