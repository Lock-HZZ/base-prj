package com.zmyc.common.util;

import java.time.LocalDate;
import java.time.ZoneId;

public class TimeUtils {

    public static final long ONE_DAY_SECONDS = 86400L;

    public static Long getTodayZeroTimestamp() {
        LocalDate today = LocalDate.now();
        return today.atStartOfDay(ZoneId.systemDefault()).toEpochSecond();
    }

    public static Long getTodayEndTimestamp() {
        return getTodayZeroTimestamp() + ONE_DAY_SECONDS;
    }
}
