package com.zmyc.listener.indexer.processor;

import com.zmyc.bamboo.core.model.EventLog;
import com.zmyc.infrastructure.entity.SwapSellDO;
import com.zmyc.infrastructure.repository.SwapSellRepository;
import com.zmyc.listener.indexer.TransactionInfo;
import com.zmyc.listener.indexer.model.SwappedModel;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Event;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.protocol.core.methods.response.Log;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 扫描 Swapped 事件，tokenIn 为指定代币时视为卖出并入库。
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class SwappedEventProcessor implements EventProcessor<SwappedModel> {

    /**
     * tokenIn 等于该地址时记为卖出
     */
    private static final String SELL_TOKEN = "0xdcd193caf7ebeaad1993d68d21f116e962ee48bd";

    private static final BigDecimal TOKEN_UNIT = new BigDecimal("1000000000000000000");

    private final SwapSellRepository swapSellRepository;

    @Override
    public Event getEvent() {
        return new Event(
                "Swapped",
                List.of(
                        new TypeReference<Address>(true) {
                        },
                        new TypeReference<Address>(true) {
                        },
                        new TypeReference<Uint256>() {
                        },
                        new TypeReference<Address>(true) {
                        },
                        new TypeReference<Uint256>() {
                        }
                )
        );
    }

    @Override
    public SwappedModel getModel(EventLog eventLog, TransactionInfo transactionInfo) {
        String[] topics = eventLog.getTopics().split(",");
        for (int i = 0; i < topics.length; i++) {
            topics[i] = topics[i].trim();
        }
        if (topics.length < 4) {
            throw new IllegalArgumentException("Swapped 事件 topics 不足: " + eventLog.getTopics());
        }

        String user = topicToAddress(topics[1]);
        String tokenIn = topicToAddress(topics[2]);
        String tokenOut = topicToAddress(topics[3]);

        List<Type> nonIndexedValues = FunctionReturnDecoder.decode(
                eventLog.getData(),
                getEvent().getNonIndexedParameters()
        );
        BigInteger amountIn = ((Uint256) nonIndexedValues.get(0)).getValue();
        BigInteger amountOut = ((Uint256) nonIndexedValues.get(1)).getValue();
        BigInteger blockNumber = transactionInfo.getTransactionReceipt().getBlockNumber();

        return new SwappedModel(
                transactionInfo.getTransaction().getHash(),
                resolveLogIndex(eventLog, transactionInfo, topics),
                user,
                tokenIn,
                toDecimal(amountIn),
                tokenOut,
                toDecimal(amountOut),
                blockNumber,
                SELL_TOKEN.equalsIgnoreCase(tokenIn)
        );
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void doBusinessLogic(Object model) {
        SwappedModel realModel = (SwappedModel) model;
        if (!realModel.isSell()) {
            log.debug("非卖出兑换, 跳过入库: tokenIn={}, tx={}", realModel.getTokenIn(), realModel.getTxHash());
            return;
        }

        SwapSellDO record = new SwapSellDO();
        record.setTxHash(realModel.getTxHash());
        record.setLogIndex(realModel.getLogIndex());
        record.setUserAddress(realModel.getUser());
        record.setTokenIn(realModel.getTokenIn());
        record.setAmountIn(realModel.getAmountIn());
        record.setTokenOut(realModel.getTokenOut());
        record.setAmountOut(realModel.getAmountOut());
        record.setBlockNumber(realModel.getBlockNumber().longValue());
        record.setCreatedAt(LocalDateTime.now());
        swapSellRepository.saveIfAbsent(record);
        log.info("卖出入库: user={}, amountIn={}, tokenOut={}, amountOut={}, tx={}",
                realModel.getUser(), realModel.getAmountIn(), realModel.getTokenOut(),
                realModel.getAmountOut(), realModel.getTxHash());
    }

    private BigDecimal toDecimal(BigInteger raw) {
        return new BigDecimal(raw).divide(TOKEN_UNIT, 18, RoundingMode.DOWN);
    }

    private String topicToAddress(String topic) {
        String hex = topic.startsWith("0x") || topic.startsWith("0X") ? topic.substring(2) : topic;
        if (hex.length() < 40) {
            throw new IllegalArgumentException("无效地址 topic: " + topic);
        }
        return "0x" + hex.substring(hex.length() - 40).toLowerCase();
    }

    private int resolveLogIndex(EventLog eventLog, TransactionInfo transactionInfo, String[] topics) {
        List<Log> logs = transactionInfo.getTransactionReceipt().getLogs();
        if (logs == null) {
            throw new IllegalStateException("交易回执缺少日志: " + eventLog.getTransactionHash());
        }
        String data = normalizeHex(eventLog.getData());
        for (Log logItem : logs) {
            if (!sameTopics(topics, logItem.getTopics())) {
                continue;
            }
            if (data.equalsIgnoreCase(normalizeHex(logItem.getData()))) {
                BigInteger logIndex = logItem.getLogIndex();
                if (logIndex == null) {
                    throw new IllegalStateException("日志索引为空: " + eventLog.getTransactionHash());
                }
                return logIndex.intValue();
            }
        }
        throw new IllegalStateException("未匹配到 Swapped 日志索引: " + eventLog.getTransactionHash());
    }

    private boolean sameTopics(String[] expected, List<String> actual) {
        if (actual == null || actual.size() != expected.length) {
            return false;
        }
        for (int i = 0; i < expected.length; i++) {
            if (!expected[i].equalsIgnoreCase(actual.get(i))) {
                return false;
            }
        }
        return true;
    }

    private String normalizeHex(String value) {
        if (value == null) {
            return "";
        }
        String trimmed = value.trim();
        if (trimmed.startsWith("0x") || trimmed.startsWith("0X")) {
            return trimmed.substring(2);
        }
        return trimmed;
    }
}
