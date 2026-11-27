import { expect } from "chai";
import { ethers, upgrades } from "hardhat";
import { Signer } from "ethers";
import "@nomicfoundation/hardhat-chai-matchers";

const TIER = ethers.parseEther("100");
const BPS = 10_000n;

describe("GameUsdt", function () {
  let owner: Signer;
  let operator: Signer;
  let p1: Signer;
  let p2: Signer;
  let p3: Signer;
  let p4: Signer;
  let p5: Signer;
  let flow: Signer;
  let weighted: Signer;
  let nft: Signer;
  let operation: Signer;
  let treasury: Signer;
  let sink: Signer;
  let up1: Signer;
  let up2: Signer;

  let usdt: any;
  let token: any;
  let referral: any;
  let router: any;
  let game: any;

  let addrs: Record<string, string>;

  async function deploy(buyTaxBps = 500) {
    const signers = await ethers.getSigners();
    [
      owner,
      operator,
      p1,
      p2,
      p3,
      p4,
      p5,
      flow,
      weighted,
      nft,
      operation,
      treasury,
      sink,
      up1,
      up2,
    ] = signers;

    addrs = {
      owner: await owner.getAddress(),
      operator: await operator.getAddress(),
      p1: await p1.getAddress(),
      p2: await p2.getAddress(),
      p3: await p3.getAddress(),
      p4: await p4.getAddress(),
      p5: await p5.getAddress(),
      flow: await flow.getAddress(),
      weighted: await weighted.getAddress(),
      nft: await nft.getAddress(),
      operation: await operation.getAddress(),
      treasury: await treasury.getAddress(),
      sink: await sink.getAddress(),
      up1: await up1.getAddress(),
      up2: await up2.getAddress(),
      wbnb: await signers[15].getAddress(), // 占位地址，mock 不校验
    };

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    usdt = await MockERC20.deploy("USDT", "USDT");
    token = await MockERC20.deploy("GameToken", "GTK");
    await usdt.waitForDeployment();
    await token.waitForDeployment();

    const MockReferralGame = await ethers.getContractFactory("MockReferralGame");
    referral = await MockReferralGame.deploy();
    await referral.waitForDeployment();

    const MockRouter = await ethers.getContractFactory("MockRouter");
    router = await MockRouter.deploy(await token.getAddress(), buyTaxBps);
    await router.waitForDeployment();

    // 给 router 备足 token 用于 swap 打出
    await token.mint(await router.getAddress(), ethers.parseEther("1000000"));

    const players = [p1, p2, p3, p4, p5];
    for (const p of players) {
      const a = await p.getAddress();
      await usdt.mint(a, ethers.parseEther("10000"));
    }

    const GameUsdt = await ethers.getContractFactory("GameUsdt");
    game = await upgrades.deployProxy(
      GameUsdt,
      [
        await token.getAddress(),
        await usdt.getAddress(),
        addrs.wbnb,
        await router.getAddress(),
        await referral.getAddress(),
        addrs.operator,
        [addrs.flow, addrs.weighted, addrs.nft, addrs.operation, addrs.treasury],
        addrs.sink,
      ],
      { kind: "uups", initializer: "initialize" }
    );
    await game.waitForDeployment();

    for (const p of players) {
      await usdt.connect(p).approve(await game.getAddress(), ethers.MaxUint256);
    }
  }

  async function fillRound(winnerIdx = 0) {
    const players = [p1, p2, p3, p4, p5];
    for (const p of players) {
      await game.connect(p).join(TIER);
    }
    return players[winnerIdx];
  }

  beforeEach(async function () {
    await deploy(500);
  });

  it("满 5 人后状态 Filled，不可重复报名", async function () {
    await fillRound();
    const round = await game.getRound(0);
    expect(round.status).to.equal(1n); // Filled
    expect(round.players.length).to.equal(5);
    // 满员后 openRound 仍指向该局，优先拦截 awaiting settlement
    await expect(game.connect(p1).join(TIER)).to.be.revertedWith(
      "round awaiting settlement"
    );
  });

  it("非 operator 不能 settle / refund", async function () {
    await fillRound();
    await expect(game.connect(p1).settle(0, addrs.p1)).to.be.revertedWith("not operator");
    await expect(game.connect(p1).refund(0)).to.be.revertedWith("not operator");
  });

  it("结算：4 人不中各拿 102U；分账钱包正确；剩余买 Token 进国库", async function () {
    await fillRound(0); // p1 中奖

    const loserAddrs = [addrs.p2, addrs.p3, addrs.p4, addrs.p5];
    const beforeLosers = await Promise.all(loserAddrs.map((a) => usdt.balanceOf(a)));
    const beforeFlow = await usdt.balanceOf(addrs.flow);
    const beforeWeighted = await usdt.balanceOf(addrs.weighted);
    const beforeNft = await usdt.balanceOf(addrs.nft);
    const beforeOp = await usdt.balanceOf(addrs.operation);
    const beforeSink = await usdt.balanceOf(addrs.sink);
    const beforeTreasuryToken = await token.balanceOf(addrs.treasury);
    const beforeGameUsdt = await usdt.balanceOf(await game.getAddress());

    expect(beforeGameUsdt).to.equal(TIER * 5n);

    await game.connect(operator).settle(0, addrs.p1);

    // 四人不中：102U
    for (let i = 0; i < 4; i++) {
      const after = await usdt.balanceOf(loserAddrs[i]);
      expect(after - beforeLosers[i]).to.equal(ethers.parseEther("102"));
    }

    // 中奖人本局不拿回 USDT
    // 代数奖无人达标 → 5% 进沉淀
    expect((await usdt.balanceOf(addrs.sink)) - beforeSink).to.equal(ethers.parseEther("5"));

    expect((await usdt.balanceOf(addrs.flow)) - beforeFlow).to.equal(ethers.parseEther("5"));
    expect((await usdt.balanceOf(addrs.weighted)) - beforeWeighted).to.equal(ethers.parseEther("3"));
    expect((await usdt.balanceOf(addrs.nft)) - beforeNft).to.equal(ethers.parseEther("3"));
    expect((await usdt.balanceOf(addrs.operation)) - beforeOp).to.equal(ethers.parseEther("3"));

    // 剩余 73U 买 Token：毛 73，税 5% → 国库到账 73*0.95
    const rest = ethers.parseEther("73");
    const expectedToken = (rest * (BPS - 500n)) / BPS;
    expect((await token.balanceOf(addrs.treasury)) - beforeTreasuryToken).to.equal(expectedToken);

    // 合约 USDT 应清空
    expect(await usdt.balanceOf(await game.getAddress())).to.equal(0n);

    const settled = await game.getRound(0);
    expect(settled.status).to.equal(2n); // Settled
    expect(settled.winner).to.equal(addrs.p1);
  });

  it("有有效直推时发放代数奖（第 1 代）", async function () {
    // up1 推荐 p1，且 up1 有 1 个有效直推（p1 报名后会 setActive）
    await referral.setReferrer(addrs.p1, addrs.up1);
    await referral.setReferrer(addrs.up2, addrs.up1); // 占位，后面激活

    await fillRound(0);

    // p1 已 active；再激活另一个直推使 up1 满足 gen2 需要 2 个？gen1 只需 1 个
    // 结算时 up1 至少有 p1 一个 active → 拿 gen1 的 1%
    const beforeUp1 = await usdt.balanceOf(addrs.up1);
    const beforeSink = await usdt.balanceOf(addrs.sink);

    await game.connect(operator).settle(0, addrs.p1);

    expect((await usdt.balanceOf(addrs.up1)) - beforeUp1).to.equal(ethers.parseEther("1"));
    // 其余 4 代未达标 → 4U 沉淀
    expect((await usdt.balanceOf(addrs.sink)) - beforeSink).to.equal(ethers.parseEther("4"));
  });

  it("amountOutMin：quoteBuy 已扣买税+滑点；真实税高于预留时 settle 失败", async function () {
    const [quoted, minOut] = await game.quoteBuy(ethers.parseEther("73"));
    expect(quoted).to.equal(ethers.parseEther("73"));
    // 73 * 0.95 * 0.97
    const expectMin =
      (((ethers.parseEther("73") * (BPS - 500n)) / BPS) * (BPS - 300n)) / BPS;
    expect(minOut).to.equal(expectMin);

    // 把 mock 真实买税调到 20%，高于合约预留 5% → swap 应失败
    await router.setBuyTaxBps(2000);
    await fillRound(0);
    await expect(game.connect(operator).settle(0, addrs.p1)).to.be.revertedWith(
      "INSUFFICIENT_OUTPUT_AMOUNT"
    );
  });

  it("refund 原路退回，合约余额清零", async function () {
    await game.connect(p1).join(TIER);
    await game.connect(p2).join(TIER);
    const b1 = await usdt.balanceOf(addrs.p1);
    const b2 = await usdt.balanceOf(addrs.p2);

    await game.connect(operator).refund(0);

    expect((await usdt.balanceOf(addrs.p1)) - b1).to.equal(TIER);
    expect((await usdt.balanceOf(addrs.p2)) - b2).to.equal(TIER);
    expect(await usdt.balanceOf(await game.getAddress())).to.equal(0n);
    expect((await game.getRound(0)).status).to.equal(3n); // Refunded
  });

  it("Filled 未结算前不能开同档新局", async function () {
    await fillRound();
    await expect(game.connect(p1).join(TIER)).to.be.reverted; // already joined or awaiting
    // 用新地址
    const [, , , , , , , , , , , , , , , extra] = await ethers.getSigners();
    await usdt.mint(await extra.getAddress(), TIER);
    await usdt.connect(extra).approve(await game.getAddress(), TIER);
    await expect(game.connect(extra).join(TIER)).to.be.revertedWith(
      "round awaiting settlement"
    );
  });

  it("winner 必须在局内；不能重复 settle", async function () {
    await fillRound(0);
    await expect(game.connect(operator).settle(0, addrs.flow)).to.be.revertedWith(
      "winner not in round"
    );
    await game.connect(operator).settle(0, addrs.p1);
    await expect(game.connect(operator).settle(0, addrs.p1)).to.be.revertedWith("not filled");
  });

  it("setSwapBuffer 合计不能 >= 100%", async function () {
    await expect(game.connect(owner).setSwapBuffer(6000, 4000)).to.be.revertedWith(
      "buffer>=100%"
    );
    await game.connect(owner).setSwapBuffer(800, 200);
    expect(await game.buyTaxBps()).to.equal(800n);
    expect(await game.slippageBps()).to.equal(200n);
  });

  it("分账比例校验：不能超过 100%", async function () {
    await expect(game.connect(owner).setLoserEachBps(3000)).to.be.revertedWith("bps>100%");
  });
});
