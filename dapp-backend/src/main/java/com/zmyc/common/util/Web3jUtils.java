package com.zmyc.common.util;

import io.micrometer.common.util.StringUtils;
import org.web3j.abi.EventEncoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Bool;
import org.web3j.abi.datatypes.Event;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.crypto.*;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.tx.RawTransactionManager;
import org.web3j.tx.gas.DefaultGasProvider;
import org.web3j.utils.Numeric;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SignatureException;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

public class Web3jUtils {
    private Web3jUtils() {
    }


    static final String personalMessagePrefix = "\u0019Ethereum Signed Message:\n";

    public static String recover(String message, String signature) throws SignatureException {
        byte[] msgBytes = message.getBytes(StandardCharsets.UTF_8);
        byte[] prefixBytes = personalMessagePrefix.getBytes(StandardCharsets.UTF_8);
        byte[] lengthBytes = String.format("%d", msgBytes.length).getBytes(StandardCharsets.UTF_8);

        ByteBuffer buffer = ByteBuffer.allocate(prefixBytes.length + lengthBytes.length + msgBytes.length);

        buffer.put(prefixBytes);
        buffer.put(lengthBytes);
        buffer.put(msgBytes);

        byte[] finalBytes = buffer.array();

        byte[] messageHash = Hash.sha3(finalBytes);
        Sign.SignatureData signatureData = extractSignature(signature);
        BigInteger publicKey = Sign.signedMessageHashToKey(messageHash, signatureData);
        String address =  "0x" + Keys.getAddress(publicKey);

        return Keys.toChecksumAddress(address);
    }

    public static boolean isSignatureValid(final String address, final String signature, final String message) {
        boolean match = false;

        final String prefix = personalMessagePrefix + message.length();
        final byte[] msgHash = Hash.sha3((prefix + message).getBytes());
        final byte[] signatureBytes = Numeric.hexStringToByteArray(signature);
        byte v = signatureBytes[64];
        if (v < 27) {
            v += 27;
        }

        final Sign.SignatureData sd = new Sign.SignatureData(v,
                Arrays.copyOfRange(signatureBytes, 0, 32),
                Arrays.copyOfRange(signatureBytes, 32, 64));

        String addressRecovered = null;

        for (int i = 0; i < 4; i++) {
            final BigInteger publicKey = Sign.recoverFromSignature((byte) i, new ECDSASignature(
                    new BigInteger(1, sd.getR()),
                    new BigInteger(1, sd.getS())), msgHash);

            if (publicKey != null) {
                addressRecovered = "0x" + Keys.getAddress(publicKey);

                if (addressRecovered.equalsIgnoreCase(address)) {
                    match = true;
                    break;
                }
            }
        }
        return match;
    }

    private static Sign.SignatureData extractSignature(String signatureHex) {
        byte[] signatureBytes = Numeric.hexStringToByteArray(signatureHex);
        byte v = signatureBytes[64];
        byte[] r = Arrays.copyOfRange(signatureBytes, 0, 32);
        byte[] s = Arrays.copyOfRange(signatureBytes, 32, 64);

        return new Sign.SignatureData(v, r, s);
    }

    public static String extractAddressFromTopic(String topic) {
        if (topic == null || topic.length() != 66 || !topic.startsWith("0x")) {
            throw new IllegalArgumentException("Invalid topic string");
        }
        return "0x" + topic.substring(26);
    }

    public static String sendErc20(Web3j web3j, String contractAddress, String privateKey,
                                   String to, BigInteger value) throws Exception {

        Credentials credentials = Credentials.create(privateKey);

        String fromAddress = credentials.getAddress();
        BigInteger balance = web3j.ethGetBalance(fromAddress, org.web3j.protocol.core.DefaultBlockParameterName.LATEST)
                .send()
                .getBalance();

        System.out.println("钱包地址: " + fromAddress);
        System.out.println("当前余额: " + balance + " wei (" + balance.divide(BigInteger.valueOf(1000000000000000000L)) + " ETH)");

        long chainId = 56;
        RawTransactionManager txManager = new RawTransactionManager(web3j, credentials, chainId);

        Function function = new Function(
                "transfer",
                Arrays.asList(new Address(to), new Uint256(value)),
                Collections.emptyList());

        String encodedFunction = org.web3j.abi.FunctionEncoder.encode(function);

        BigInteger gasPrice = web3j.ethGasPrice().send().getGasPrice();

        BigInteger gasLimit = BigInteger.valueOf(80000);

        BigInteger adjustedGasPrice = gasPrice.multiply(BigInteger.valueOf(110))
                .divide(BigInteger.valueOf(100));

        BigInteger estimatedGasCost = adjustedGasPrice.multiply(gasLimit);

        System.out.println("Gas配置 - gasPrice: " + adjustedGasPrice + " wei, gasLimit: " + gasLimit);
        System.out.println("预估gas费用: " + estimatedGasCost + " wei (" +
                estimatedGasCost.divide(BigInteger.valueOf(1000000000000000000L)) + " ETH)");

        // 检查余额是否足够支付 gas
        if (balance.compareTo(estimatedGasCost) < 0) {
            throw new RuntimeException(String.format(
                    "钱包余额不足以支付gas费用。需要: %s wei, 当前: %s wei, 缺少: %s wei",
                    estimatedGasCost, balance, estimatedGasCost.subtract(balance)
            ));
        }

        org.web3j.protocol.core.methods.response.EthSendTransaction response =
                txManager.sendTransaction(
                        adjustedGasPrice,
                        gasLimit,
                        contractAddress,
                        encodedFunction,
                        BigInteger.ZERO
                );

        String txHash = response.getTransactionHash();
        System.out.println("交易已发送，TxHash: " + txHash);
        if(StringUtils.isEmpty(txHash)){
            throw new RuntimeException(response.getError().getMessage());
        }
        return txHash;
    }
}
