import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';

/** BSC 主网官方 USDT（18 decimals） */
export const BSC_USDT = '0x55d398326f99059fF775485246999027B3197955';

export type AnubisMode = 'test' | 'prod';

export interface AnubisDeployConfig {
  /** test：自部署 MockUSDT/MockOFT；prod：用正式地址 */
  mode: AnubisMode;

  /** 生产 USDT；prod 默认 …7955。test 留空则部署 MockUSDT */
  usdt: string;
  /** 生产 OFT。test 留空则部署 MockOFT */
  oft: string;

  /** EIP-712 后端签名地址 */
  signer: string;
  /** 合约 Owner（可升级 / 改配置） */
  owner: string;
  /** USDT 收款国库（预售直付 + 上分） */
  treasury: string;
  /** OFT 提现税收款 */
  taxWallet: string;

  /** Deposit 分账：50% 做市 / 45% 保险 / 5% 运维 */
  marketMaker: string;
  insurance: string;
  ops: string;

  /** 部署后自动 setOpenTier（0=不改，保持关闭） */
  openTier: number;

  /** test：mint MockUSDT 数量（ether 字符串） */
  mintUsdtAmount: string;
  /** test：mint MockOFT 到 Withdraw 的数量（ether 字符串） */
  mintOftToWithdraw: string;
}

export function assertAddress(label: string, addr: string) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) {
    throw new Error(`[config] ${label} 不是合法地址: ${addr}`);
  }
  if (/^0x0{40}$/.test(addr)) {
    throw new Error(`[config] ${label} 不能为零地址`);
  }
}

function envOr(key: string, fallback: string): string {
  const v = process.env[key];
  return v && v.trim() ? v.trim() : fallback;
}

function envAddr(key: string, fallback = ''): string {
  return envOr(key, fallback);
}

/**
 * 环境变量（可选）：
 *   ANUBIS_MODE=test|prod
 *   ANUBIS_USDT / ANUBIS_OFT
 *   ANUBIS_SIGNER / ANUBIS_OWNER / ANUBIS_TREASURY / ANUBIS_TAX_WALLET
 *   ANUBIS_MARKET_MAKER / ANUBIS_INSURANCE / ANUBIS_OPS
 *   ANUBIS_OPEN_TIER / ANUBIS_MINT_USDT / ANUBIS_MINT_OFT
 */
export function getAnubisConfig(deployerFallback = ''): AnubisDeployConfig {
  const mode = (envOr('ANUBIS_MODE', 'test').toLowerCase() === 'prod' ? 'prod' : 'test') as AnubisMode;
  const d = deployerFallback;

  return {
    mode,
    usdt: envAddr('ANUBIS_USDT', mode === 'prod' ? BSC_USDT : ''),
    oft: envAddr('ANUBIS_OFT', ''),
    signer: envAddr('ANUBIS_SIGNER', d),
    owner: envAddr('ANUBIS_OWNER', d),
    treasury: envAddr('ANUBIS_TREASURY', d),
    taxWallet: envAddr('ANUBIS_TAX_WALLET', d),
    marketMaker: envAddr('ANUBIS_MARKET_MAKER', d),
    insurance: envAddr('ANUBIS_INSURANCE', d),
    ops: envAddr('ANUBIS_OPS', d),
    openTier: Number(envOr('ANUBIS_OPEN_TIER', '0')),
    mintUsdtAmount: envOr('ANUBIS_MINT_USDT', '1000000'),
    mintOftToWithdraw: envOr('ANUBIS_MINT_OFT', '10000000'),
  };
}

export function assertAnubisConfig(cfg: AnubisDeployConfig) {
  assertAddress('signer', cfg.signer);
  assertAddress('owner', cfg.owner);
  assertAddress('treasury', cfg.treasury);
  assertAddress('taxWallet', cfg.taxWallet);
  assertAddress('marketMaker', cfg.marketMaker);
  assertAddress('insurance', cfg.insurance);
  assertAddress('ops', cfg.ops);

  if (cfg.mode === 'prod') {
    assertAddress('usdt', cfg.usdt || BSC_USDT);
    assertAddress('oft', cfg.oft);
  } else {
    if (cfg.usdt) assertAddress('usdt', cfg.usdt);
    if (cfg.oft) assertAddress('oft', cfg.oft);
  }

  if (cfg.openTier < 0 || cfg.openTier > 4) {
    throw new Error(`[config] openTier 须为 0–4，当前: ${cfg.openTier}`);
  }
}

export async function loadAnubisConfig(hre: HardhatRuntimeEnvironment): Promise<AnubisDeployConfig> {
  const { deployer } = await hre.getNamedAccounts();
  const cfg = getAnubisConfig(deployer);
  assertAnubisConfig(cfg);
  return cfg;
}

export async function resolveToken(
  hre: HardhatRuntimeEnvironment,
  kind: 'usdt' | 'oft',
  configured: string
): Promise<string> {
  if (configured) {
    assertAddress(kind, configured);
    return configured;
  }
  const name = kind === 'usdt' ? 'MockUSDT' : 'MockOFT';
  const dep = await hre.deployments.getOrNull(name);
  if (!dep) {
    throw new Error(`[deploy] ${kind} 未配置且未部署 ${name}，请先跑 tokens 或设置 ANUBIS_${kind.toUpperCase()}`);
  }
  return dep.address;
}

const func: DeployFunction = async function (_hre: HardhatRuntimeEnvironment) {};
func.tags = ['config'];
func.skip = async () => true;
export default func;
