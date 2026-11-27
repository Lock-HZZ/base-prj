import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-verify';
import '@nomicfoundation/hardhat-ethers';
import 'hardhat-deploy';
import { CHAINID } from './constants/constants';
import * as dotenv from 'dotenv'
import '@openzeppelin/hardhat-upgrades';
import '@typechain/hardhat';

// 根据 NODE_ENV 选择不同的环境文件
const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
dotenv.config({ path: envFile })

/** 仅保留合法 32 字节私钥，避免 ACCOUNTS 占位符导致 Hardhat 启动失败 */
function accountsFromEnv(): string[] | { mnemonic: string } {
  const raw = process.env.ACCOUNTS;
  const keys = (raw || '')
    .split(',')
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean)
    .map((k) => (k.startsWith('0x') ? k : `0x${k}`))
    .filter((k) => /^0x[0-9a-fA-F]{64}$/.test(k));

  if (keys.length === 0) {
    console.warn(
      '[hardhat.config] ACCOUNTS 未配置或格式无效，已回退默认测试助记词（0xf39F…）。\n' +
        '  请在 contracts/.env 写入: ACCOUNTS=0x你的64位私钥（保存后再部署）'
    );
    return {
      mnemonic: process.env.MNEMONIC || 'test test test test test test test test test test test junk',
    };
  }
  return keys;
}

const remoteAccounts = accountsFromEnv();

const config: HardhatUserConfig = {
  paths: {
    tests: "./test",
    sources: "./contracts",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  networks: {
    hardhat: {
      chainId: CHAINID.HARDHAT_NETWORK,
      allowUnlimitedContractSize: true,
      mining: {
        auto: true,
        interval: 0
      },
      accounts: {
        mnemonic: process.env.MNEMONIC || "test test test test test test test test test test test junk",
        path: "m/44'/60'/0'/0",
        initialIndex: 0,
        count: 20,
        accountsBalance: "10000000000000000000000"
      }
    },
    local: {
      chainId: 31337,
      url: "http://localhost:8545",
      accounts: {
        mnemonic: process.env.MNEMONIC || "test test test test test test test test test test test junk",
        path: "m/44'/60'/0'/0",
        initialIndex: 0,
        count: 20,
        accountsBalance: "10000000000000000000000"
      }
    },
    goerli: {
      chainId: 0x5,
      url: "https://rpc.ankr.com/eth_goerli",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    arbitrum: {
      chainId: 0xa4b1,
      url: "https://arb1.arbitrum.io/rpc",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    linea_testnet: {
      chainId: 0xe704,
      url: "https://rpc.goerli.linea.build",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    linea: {
      chainId: 0xe708,
      url: "https://1rpc.io/linea",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    polygon: {
      chainId: 0x89,
      url: "https://rpc-mainnet.matic.quiknode.pro",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    base_sepolia: {
      chainId: 0x14a34,
      url: "https://sepolia.base.org",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    base_mainnet: {
      chainId: 0x2105,
      url: "https://base.gateway.tenderly.co/3UwfQ6qxibPgEXAkP1hwEY",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    bsc_mainnet:  {
      chainId: 0x38,
      url: process.env.BSC_URL || "https://bsc.blockrazor.xyz",
      accounts: remoteAccounts,
    },
    bsc_test:  {
      chainId: 0x61,
      url: process.env.BSC_TEST_URL || "https://bsc-testnet.public.blastapi.io",
      accounts: remoteAccounts,
    },
    ju_test:  {
      chainId: 0x31767,
      url: "https://testnet-rpc.juchain.org",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    ju:  {
      chainId: 0x33450,
      url: "https://rpc.juchain.org",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    ju_main:  {
      chainId: 0x33450,
      url: "https://rpc.juchain.org",
      accounts: process.env.ACCOUNTS?.split(",")
    },
    okx:  {
      chainId: 0xc4,
      url: "https://rpc.xlayer.tech",
      accounts: process.env.ACCOUNTS?.split(",")
    }
  },
  etherscan: {
    apiKey: "4WDKHWQFHJXBPB282F5PGIJCFYZJSABNW6",
    customChains: [
      {
        network: "bsc_mainnet",
        chainId: 56,
        urls: {
          apiURL: "https://api.bscscan.com/api",
          browserURL: "https://bscscan.com"
        }
      }
    ]
  },
  namedAccounts: {
    deployer: 0,
  },
  solidity: {
    compilers: [
      {
        version: "0.8.26",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
          evmVersion: "cancun",
          metadata: {
            bytecodeHash: "none"
          }
        }
      }
    ]
  },
  mocha: {
    timeout: 60000
  },
};

export default config;
