import { expect } from "chai";
import { ethers, upgrades } from "hardhat";
import { Signer } from "ethers";
import "@nomicfoundation/hardhat-chai-matchers";

// 测试用小额档位（对应生产 20 / 50 / 100）
const TIER_02 = ethers.parseEther("0.2");
const TIER_05 = ethers.parseEther("0.5");
const TIER_1 = ethers.parseEther("1");

describe("EcoGame", function () {
  let owner: Signer;
  let operator: Signer;
  let players: Signer[];
  let flow: Signer;
  let operation: Signer;
  let sink: Signer;
  let treasury: Signer;

  let usdt: any;
  let token: any;
  let referral: any;
  let router: any;
  let sunshine: any;
  let buyPool: any;
  let game: any;
  let addrs: any;

  beforeEach(async function () {
    const signers = await ethers.getSigners();
    owner = signers[0];
    operator = signers[1];
    players = signers.slice(2, 7);
    flow = signers[7];
    operation = signers[8];
    sink = signers[9];
    treasury = signers[10];

    addrs = {
      operator: await operator.getAddress(),
      flow: await flow.getAddress(),
      operation: await operation.getAddress(),
      sink: await sink.getAddress(),
      treasury: await treasury.getAddress(),
      wbnb: await signers[11].getAddress(),
      players: await Promise.all(players.map((p) => p.getAddress())),
    };

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    usdt = await MockERC20.deploy("USDT", "USDT");
    token = await MockERC20.deploy("GTK", "GTK");
    await usdt.waitForDeployment();
    await token.waitForDeployment();

    const MockReferralGame = await ethers.getContractFactory("MockReferralGame");
    referral = await MockReferralGame.deploy();
    await referral.waitForDeployment();

    const MockRouter = await ethers.getContractFactory("MockRouter");
    router = await MockRouter.deploy(await token.getAddress(), 500);
    await router.waitForDeployment();
    await token.mint(await router.getAddress(), ethers.parseEther("1000000"));

    for (const p of players) {
      const a = await p.getAddress();
      await usdt.mint(a, ethers.parseEther("100"));
    }

    sunshine = await upgrades.deployProxy(
      await ethers.getContractFactory("SunshinePool"),
      [await usdt.getAddress(), addrs.operator],
      { kind: "uups" }
    );
    await sunshine.waitForDeployment();

    buyPool = await upgrades.deployProxy(
      await ethers.getContractFactory("BuyPool"),
      [
        await usdt.getAddress(),
        await token.getAddress(),
        addrs.wbnb,
        await router.getAddress(),
        addrs.treasury,
        addrs.operator,
      ],
      { kind: "uups" }
    );
    await buyPool.waitForDeployment();

    game = await upgrades.deployProxy(
      await ethers.getContractFactory("EcoGame"),
      [
        await usdt.getAddress(),
        await referral.getAddress(),
        addrs.operator,
        await sunshine.getAddress(),
        await buyPool.getAddress(),
        [addrs.flow, addrs.operation, addrs.sink],
      ],
      { kind: "uups" }
    );
    await game.waitForDeployment();

    await sunshine.setGame(await game.getAddress());
    await buyPool.setGame(await game.getAddress());

    for (const p of players) {
      await usdt.connect(p).approve(await game.getAddress(), ethers.MaxUint256);
    }
  });

  async function fill(tier = TIER_1) {
    for (const p of players) {
      await game.connect(p).join(tier);
    }
  }

  it("1U 档：5 人满员 settle 分账正确", async function () {
    await fill(TIER_1);
    const winners = [addrs.players[0], addrs.players[1], addrs.players[2]];
    const losers = [addrs.players[3], addrs.players[4]];

    const beforeL0 = await usdt.balanceOf(losers[0]);
    const beforeL1 = await usdt.balanceOf(losers[1]);
    const beforeFlow = await usdt.balanceOf(addrs.flow);
    const beforeOp = await usdt.balanceOf(addrs.operation);
    const beforeSun = await usdt.balanceOf(await sunshine.getAddress());
    const beforeBuy = await usdt.balanceOf(await buyPool.getAddress());
    const beforeSink = await usdt.balanceOf(addrs.sink);

    await game.connect(operator).settle(0, winners);

    // pool = 3U；不中奖各 1+0.09=1.09
    expect((await usdt.balanceOf(losers[0])) - beforeL0).to.equal(ethers.parseEther("1.09"));
    expect((await usdt.balanceOf(losers[1])) - beforeL1).to.equal(ethers.parseEther("1.09"));

    // 代数无人 → 7%*3=0.21 沉淀
    expect((await usdt.balanceOf(addrs.sink)) - beforeSink).to.equal(ethers.parseEther("0.21"));
    expect((await usdt.balanceOf(addrs.flow)) - beforeFlow).to.equal(ethers.parseEther("0.09"));
    expect((await usdt.balanceOf(addrs.operation)) - beforeOp).to.equal(ethers.parseEther("0.06"));
    expect((await usdt.balanceOf(await sunshine.getAddress())) - beforeSun).to.equal(
      ethers.parseEther("0.36")
    );
    expect((await usdt.balanceOf(await buyPool.getAddress())) - beforeBuy).to.equal(
      ethers.parseEther("2.1")
    );

    const dayId = await sunshine.currentDayId();
    const info = await sunshine.dayInfo(dayId);
    expect(info.inflow).to.equal(ethers.parseEther("0.36"));
    expect(info.weight).to.equal(ethers.parseEther("3")); // 3*1
  });

  it("0.2U 档阳光注资但不计权重", async function () {
    await fill(TIER_02);
    const winners = [addrs.players[0], addrs.players[1], addrs.players[2]];
    await game.connect(operator).settle(0, winners);

    const dayId = await sunshine.currentDayId();
    const info = await sunshine.dayInfo(dayId);
    // pool=0.6U, 12%=0.072U
    expect(info.inflow).to.equal(ethers.parseEther("0.072"));
    expect(info.weight).to.equal(0n);
  });

  it("0.5U 档可组局并结算", async function () {
    await fill(TIER_05);
    await game
      .connect(operator)
      .settle(0, [addrs.players[0], addrs.players[1], addrs.players[2]]);
    const round = await game.getRound(0);
    expect(round.status).to.equal(2n); // Settled
    expect(round.entryAmount).to.equal(TIER_05);
  });

  it("BuyPool buyStep / dipBuy 可执行", async function () {
    await fill(TIER_1);
    await game
      .connect(operator)
      .settle(0, [addrs.players[0], addrs.players[1], addrs.players[2]]);

    const before = await token.balanceOf(addrs.treasury);
    await buyPool.connect(operator).buyStep();
    expect(await token.balanceOf(addrs.treasury)).to.be.gt(before);

    const before2 = await token.balanceOf(addrs.treasury);
    await buyPool.connect(operator).dipBuy();
    expect(await token.balanceOf(addrs.treasury)).to.be.gt(before2);
  });

  it("需 3 个不重复中奖人", async function () {
    await fill(TIER_1);
    await expect(
      game.connect(operator).settle(0, [addrs.players[0], addrs.players[0], addrs.players[1]])
    ).to.be.revertedWith("dup winner");
  });
});
