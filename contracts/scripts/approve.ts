import { ethers } from 'hardhat';
import dotenv from 'dotenv';
dotenv.config();

async function main() {
    console.log('🚀 approve...\n');

    const tokenAddress =  "0xf98fa163c25c0cf30ea5e98a9d4ce35045855b1f";
    const abi = [
        "function approve(address spender, uint256 amount) public returns (bool)"
    ];

    const [signer] = await ethers.getSigners();
    console.log(`   Signer: ${signer.address}`);
    console.log(`   tokenAddress: ${tokenAddress}`);

   // approve
    const token = new ethers.Contract(tokenAddress, abi, signer);
    const tx = await token.approve("0xB2c9290F23b4C112390A5598f76a26534a1B63de", BigInt(10000000000) * BigInt(10 ** 18));
    const receipt = await (tx as any).wait();
    console.log(`   Transaction hash: ${receipt?.hash || receipt?.transactionHash}`);
    console.log(`   Block number: ${receipt?.blockNumber}`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('\n❌ Error:', error);
        process.exit(1);
    });
