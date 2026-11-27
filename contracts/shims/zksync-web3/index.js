// Stub: hardhat-deploy 会静态 import zksync-web3，与 ethers v6 不兼容。
// 本项目不用 zkSync，提供空实现即可让 Hardhat 启动。
class Dummy {}
module.exports = {
  Provider: Dummy,
  Web3Provider: Dummy,
  Signer: Dummy,
  Wallet: Dummy,
  Contract: Dummy,
  ContractFactory: Dummy,
  AdapterL1: () => Dummy,
  AdapterL2: () => Dummy,
  EIP712Signer: Dummy,
};
