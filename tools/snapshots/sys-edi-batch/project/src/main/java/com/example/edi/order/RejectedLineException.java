package com.example.edi.order;

/** 確認でエラーになった行：エラー行としてレポートに出し、ほかの行は取り込む */
public class RejectedLineException extends RuntimeException {

    private final String code;

    public RejectedLineException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String code() {
        return code;
    }
}
