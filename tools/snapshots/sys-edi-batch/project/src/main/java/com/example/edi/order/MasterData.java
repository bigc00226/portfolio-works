package com.example.edi.order;

import java.util.HashMap;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** マスタ：取引先・自社の商品・取引先品番の変換表 */
@Component
public class MasterData {

    public record Partner(String code, String name, String fileFormat, int transitDays) {
    }

    public record Item(String itemCode, String jan, String name, int leadDays) {
    }

    private final JdbcTemplate jdbc;

    public MasterData(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Partner partner(String code) {
        return jdbc.queryForObject("SELECT code, name, file_format, transit_days FROM partners WHERE code = ?",
                (rs, i) -> new Partner(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4)), code);
    }

    /** 自社品番 → 商品 */
    public Map<String, Item> items() {
        Map<String, Item> items = new HashMap<>();
        jdbc.query("SELECT item_code, jan, name, lead_days FROM items",
                rs -> { items.put(rs.getString(1), new Item(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4))); });
        return items;
    }

    /** 取引先品番 → 自社品番 */
    public Map<String, String> itemMap(String partnerCode) {
        Map<String, String> map = new HashMap<>();
        jdbc.query("SELECT partner_item_code, item_code FROM item_map WHERE partner_code = ?",
                rs -> { map.put(rs.getString(1), rs.getString(2)); }, partnerCode);
        return map;
    }
}
