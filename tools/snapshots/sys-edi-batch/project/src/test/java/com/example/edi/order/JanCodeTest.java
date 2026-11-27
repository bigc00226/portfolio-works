package com.example.edi.order;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class JanCodeTest {

    @Test
    void チェックデジットを計算する() {
        assertEquals(4, JanCode.checkDigit("9520010100114"));
        assertTrue(JanCode.isValid("9520010100114"));
    }

    @Test
    void 打ち間違いを見つける() {
        assertFalse(JanCode.isValid("9520010100115")); // チェックデジットが違う
        assertFalse(JanCode.isValid("9520010101114")); // 途中の 1 桁が違う
        assertFalse(JanCode.isValid("952001010011"));  // 12 桁
    }
}
