package com.example.edi.order;

/** JAN コード（13 桁）：最後の 1 桁はチェックデジット（モジュラス 10・ウェイト 1 と 3） */
public final class JanCode {

    private JanCode() {
    }

    /** 先頭 12 桁から計算したチェックデジット */
    public static int checkDigit(String jan) {
        int sum = 0;
        for (int i = 0; i < 12; i++) {
            int d = jan.charAt(i) - '0';
            sum += (i % 2 == 0) ? d : d * 3; // 左から奇数桁は 1 倍、偶数桁は 3 倍
        }
        return (10 - sum % 10) % 10;
    }

    public static boolean isValid(String jan) {
        return jan != null && jan.matches("\\d{13}") && checkDigit(jan) == jan.charAt(12) - '0';
    }
}
