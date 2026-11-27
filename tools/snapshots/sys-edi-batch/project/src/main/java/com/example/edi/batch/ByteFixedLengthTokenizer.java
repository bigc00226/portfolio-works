package com.example.edi.batch;

import java.nio.charset.Charset;

import org.springframework.batch.infrastructure.item.file.transform.DefaultFieldSet;
import org.springframework.batch.infrastructure.item.file.transform.FieldSet;
import org.springframework.batch.infrastructure.item.file.transform.LineTokenizer;
import org.springframework.batch.infrastructure.item.file.transform.Range;

/** 固定長の行を「バイト」の位置で切り分ける（FixedLengthTokenizer は文字数で数えるので、全角があると桁がずれる） */
public class ByteFixedLengthTokenizer implements LineTokenizer {

    private final Charset charset;
    private final String[] names;
    private final Range[] ranges;

    public ByteFixedLengthTokenizer(Charset charset, String[] names, Range[] ranges) {
        this.charset = charset;
        this.names = names;
        this.ranges = ranges;
    }

    @Override
    public FieldSet tokenize(String line) {
        byte[] bytes = line.getBytes(charset); // 全角は 2 バイト
        String[] values = new String[ranges.length];
        for (int i = 0; i < ranges.length; i++) {
            int from = ranges[i].getMin() - 1;
            int to = Math.min(ranges[i].getMax(), bytes.length); // 末尾の空白を省いて送ってくる行もある
            values[i] = from < to ? new String(bytes, from, to - from, charset) : "";
        }
        return new DefaultFieldSet(values, names);
    }
}
