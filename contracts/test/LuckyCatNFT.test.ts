import { expect } from "chai";
import { ethers } from "hardhat";
import { Signer } from "ethers";
import "@nomicfoundation/hardhat-chai-matchers";

const DEAD = "0x000000000000000000000000000000000000dEaD";
const UNIT = ethers.parseEther("300"); // token == usdt 时 1:1

describe("LuckyCatNFT", function () {
  let owner: Signer;
  let buyer: Signer;
  let referrer: Signer;
  let minter: Signer;
  let other: Signer;

  let buyerAddr: string;
  let referrerAddr: string;
  let minterAddr: string;
  let otherAddr: string;

  let token: any;
  let referral: any;
  let nft: any;
  let treasury: string;
  let foundation: string;

  beforeEach(async function () {
    [owner, buyer, referrer, minter, other] = await ethers.getSigners();
    buyerAddr = await buyer.getAddress();
    referrerAddr = await referrer.getAddress();
    minterAddr = await minter.getAddress();
    otherAddr = await other.getAddress();

    treasury = otherAddr;

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    token = await MockERC20.deploy("GameToken", "GTK");
    await token.waitForDeployment();
    const tokenAddr = await token.getAddress();

    const signers = await ethers.getSigners();
    foundation = await signers[5].getAddress();

    const MockReferral = await ethers.getContractFactory("MockReferral");
    referral = await MockReferral.deploy();
    await referral.waitForDeployment();

    const LuckyCatNFT = await ethers.getContractFactory("LuckyCatNFT");
    nft = await LuckyCatNFT.deploy(
      tokenAddr,
      tokenAddr, // usdt == token，跳过 pair 计价
      ethers.ZeroAddress,
      ethers.ZeroAddress,
      ethers.ZeroAddress,
      await referral.getAddress(),
      treasury,
      foundation,
      "ipfs://image"
    );
    await nft.waitForDeployment();

    await nft.connect(owner).setMinter(minterAddr);

    await token.mint(buyerAddr, ethers.parseEther("1000000"));
    await token.connect(buyer).approve(await nft.getAddress(), ethers.MaxUint256);
  });

  it("referralBps: 第1张15%，递增到最高20%", async function () {
    expect(await nft.referralBps(1)).to.equal(1500n);
    expect(await nft.referralBps(2)).to.equal(1600n);
    expect(await nft.referralBps(6)).to.equal(2000n);
    expect(await nft.referralBps(100)).to.equal(2000n);
  });

  it("无上级铸造：20%国库 + 10%基金会 + 70%销毁", async function () {
    const treasuryBefore = await token.balanceOf(treasury);
    const foundationBefore = await token.balanceOf(foundation);
    const deadBefore = await token.balanceOf(DEAD);

    await nft.connect(buyer).mint(1);

    expect(await nft.ownerOf(1)).to.equal(buyerAddr);
    expect(await nft.totalMinted()).to.equal(1n);

    expect(await token.balanceOf(treasury)).to.equal(treasuryBefore + (UNIT * 2000n) / 10000n);
    expect(await token.balanceOf(foundation)).to.equal(foundationBefore + (UNIT * 1000n) / 10000n);
    expect(await token.balanceOf(DEAD)).to.equal(deadBefore + (UNIT * 7000n) / 10000n);
  });

  it("有上级：第1张直推15%，剩余销毁55%", async function () {
    await referral.setReferrer(buyerAddr, referrerAddr);

    const refBefore = await token.balanceOf(referrerAddr);
    const deadBefore = await token.balanceOf(DEAD);
    const treasuryBefore = await token.balanceOf(treasury);
    const foundationBefore = await token.balanceOf(foundation);

    await nft.connect(buyer).mint(1);

    expect(await nft.directMintCount(referrerAddr)).to.equal(1n);
    expect(await token.balanceOf(referrerAddr)).to.equal(refBefore + (UNIT * 1500n) / 10000n);
    expect(await token.balanceOf(treasury)).to.equal(treasuryBefore + (UNIT * 2000n) / 10000n);
    expect(await token.balanceOf(foundation)).to.equal(foundationBefore + (UNIT * 1000n) / 10000n);
    expect(await token.balanceOf(DEAD)).to.equal(deadBefore + (UNIT * 5500n) / 10000n);
  });

  it("一次铸造3张：直推按 15%/16%/17% 阶梯累加", async function () {
    await referral.setReferrer(buyerAddr, referrerAddr);

    const refBefore = await token.balanceOf(referrerAddr);
    await nft.connect(buyer).mint(3);

    const expected =
      (UNIT * 1500n) / 10000n +
      (UNIT * 1600n) / 10000n +
      (UNIT * 1700n) / 10000n;

    expect(await nft.directMintCount(referrerAddr)).to.equal(3n);
    expect(await token.balanceOf(referrerAddr)).to.equal(refBefore + expected);
    expect(await nft.totalMinted()).to.equal(3n);
    expect(await nft.ownerOf(1)).to.equal(buyerAddr);
    expect(await nft.ownerOf(3)).to.equal(buyerAddr);
  });

  it("直推比例封顶20%", async function () {
    await referral.setReferrer(buyerAddr, referrerAddr);

    await nft.connect(buyer).mint(5);
    expect(await nft.directMintCount(referrerAddr)).to.equal(5n);

    const refBefore = await token.balanceOf(referrerAddr);
    await nft.connect(buyer).mint(1);
    expect(await nft.directMintCount(referrerAddr)).to.equal(6n);
    expect(await token.balanceOf(referrerAddr)).to.equal(refBefore + (UNIT * 2000n) / 10000n);
  });

  it("minter 可免费批量 mintFor，不扣币、不分配", async function () {
    const buyerBalBefore = await token.balanceOf(buyerAddr);
    const deadBefore = await token.balanceOf(DEAD);
    const treasuryBefore = await token.balanceOf(treasury);

    await nft.connect(minter).mintFor([buyerAddr, otherAddr], [2, 1]);

    expect(await nft.totalMinted()).to.equal(3n);
    expect(await nft.ownerOf(1)).to.equal(buyerAddr);
    expect(await nft.ownerOf(2)).to.equal(buyerAddr);
    expect(await nft.ownerOf(3)).to.equal(otherAddr);

    expect(await token.balanceOf(buyerAddr)).to.equal(buyerBalBefore);
    expect(await token.balanceOf(DEAD)).to.equal(deadBefore);
    expect(await token.balanceOf(treasury)).to.equal(treasuryBefore);
  });

  it("非 minter 不能 mintFor", async function () {
    await expect(nft.connect(buyer).mintFor([buyerAddr], [1])).to.be.revertedWith("not minter");
  });

  it("售罄后不能再 mint", async function () {
    const batches: string[] = [];
    const qtys: number[] = [];
    let left = 314;
    while (left > 0) {
      const q = Math.min(50, left);
      batches.push(buyerAddr);
      qtys.push(q);
      left -= q;
    }
    await nft.connect(minter).mintFor(batches, qtys);
    expect(await nft.totalMinted()).to.equal(314n);

    await expect(nft.connect(buyer).mint(1)).to.be.revertedWith("sold out");
    await expect(nft.connect(minter).mintFor([buyerAddr], [1])).to.be.revertedWith("sold out");
  });
});
