/*
 * The trading partners' files of the sys-edi-batch video (fictional data): the partners, stores, order numbers and
 * quantities are made up (deterministic: java.util.Random with fixed seeds). JAN codes use GS1's prefix 952, reserved
 * for examples. Run with the JDK's single-file launcher:
 *
 *   java tools/snapshots/sys-edi-batch/MakeSamples.java <project folder>
 *
 * Writes into the project:
 *   inbox/T0012/ORD20261105-0640.csv   みほんマート, CSV UTF-8, 120 lines (4 error lines)
 *   inbox/T0027/JUC1105A.DAT           サンプルホームセンター, fixed length 128 bytes, MS932 (Windows-31J), CRLF, 60 lines
 *                                      (①② in item names, ～ in one item name, 2 error lines)
 *   inbox/T0012/ORD20261105-0800.csv   260 lines: from data line 229 on, December delivery dates (年末の先行発注), 2 errors
 *   src/test/resources/samples/T0012-sample.csv (10 lines, E01 + E05), T0012-december.csv (150 lines, December from 121),
 *   src/test/resources/samples/T0027-sample.dat (3 lines: full-width store name, ① in the item name, ～ in the item name)
 */
import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class MakeSamples {

    static final Charset MS932 = Charset.forName("Windows-31J");
    static final LocalDate ORDER_DATE = LocalDate.of(2026, 11, 5);

    record It(String code, String jan, String t12, String n12, String t27, String n27, int price, int lead) {
    }

    static final It[] ITEMS = {
        new It("K-1001", "9520010100114", "MM-10011", "ステンレス保存容器 角型S", "27-00041", "ステンレス保存容器 角型①", 680, 2),
        new It("K-1002", "9520010100282", "MM-10012", "ステンレス保存容器 角型M", "27-00042", "ステンレス保存容器 角型②", 880, 2),
        new It("K-1101", "9520010200104", "MM-11010", "耐熱ガラス保存容器 300ml", "27-00113", "ガラス保存容器 300ml", 520, 3),
        new It("K-1102", "9520010200272", "MM-11020", "耐熱ガラス保存容器 500ml", "27-00115", "ガラス保存容器 500ml", 640, 3),
        new It("K-1103", "9520010200340", "MM-11030", "耐熱ガラス保存容器 3点セット 300～500ml", "27-00119", "ガラス保存容器 300～500ml", 1480, 3),
        new It("K-2001", "9520020100197", "MM-20010", "キッチンタオル 20枚", "27-00201", "キッチンタオル ２０枚", 198, 1),
        new It("K-2002", "9520020100265", "MM-20020", "食器用スポンジ 5個入", "27-00205", "食器用スポンジ ５個", 238, 1),
        new It("K-2101", "9520020200187", "MM-21010", "抗菌まな板 Mサイズ", "27-00218", "抗菌まな板 Ｍ", 980, 2),
        new It("K-3001", "9520030100170", "MM-30048", "ステンレス水筒 480ml", "27-00301", "ステンレス水筒 480ml", 1280, 2),
        new It("K-3002", "9520030100248", "MM-30080", "ステンレス水筒 800ml", "27-00302", "ステンレス水筒 800ml", 1680, 2),
        new It("K-4001", "9520040100153", "MM-40030", "綿ふきん 3枚組", "27-00410", "綿ふきん ３枚組", 358, 1),
        new It("K-4101", "9520040200143", "MM-41050", "計量カップ 500ml", "27-00415", "計量カップ 500ml", 298, 1),
    };
    static final String[][] T12_STORES = {{"S012", "みほんマート 北町店"}, {"S015", "みほんマート 駅前店"}, {"S021", "みほんマート 南台店"}, {"S034", "みほんマート 西口店"}};
    static final String[][] T27_STORES = {{"0101", "サンプルＨＣ　北店"}, {"0102", "サンプルＨＣ　東店"}, {"0103", "サンプルＨＣ　中央店"}};

    record Line(String orderNo, int lineNo, String store, String storeName, String jan, String pcode, String name, int qty, int price, LocalDate delivery) {
    }

    /** weekdays from..to */
    static List<LocalDate> weekdays(LocalDate from, LocalDate to) {
        List<LocalDate> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            if (d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY && d.getDayOfMonth() != 23) {
                out.add(d);
            }
        }
        return out;
    }

    /** orders of 1–6 lines until `count` lines; delivery dates from `days` (later ones from `late` after line `lateFrom`) */
    static List<Line> orders(boolean t27, int count, long seed, String prefix, List<LocalDate> days, List<LocalDate> late, int lateFrom) {
        Random r = new Random(seed);
        List<Line> out = new ArrayList<>();
        int order = 0;
        while (out.size() < count) {
            order++;
            String[] store = (t27 ? T27_STORES : T12_STORES)[r.nextInt(t27 ? T27_STORES.length : T12_STORES.length)];
            int n = 1 + r.nextInt(6);
            boolean isLate = late != null && out.size() + 1 >= lateFrom;
            LocalDate delivery = (isLate ? late : days).get(r.nextInt((isLate ? late : days).size()));
            List<Integer> used = new ArrayList<>();
            for (int i = 1; i <= n && out.size() < count; i++) {
                int k;
                do {
                    k = r.nextInt(ITEMS.length);
                } while (used.contains(k));
                used.add(k);
                It it = ITEMS[k];
                int qty = (1 + r.nextInt(8)) * (it.price() >= 1000 ? 2 : 6);
                String no = t27 ? String.format("%s%02d", prefix, order) : String.format("%s%04d", prefix, order);
                out.add(new Line(no, i, store[0], store[1], it.jan(), t27 ? it.t27() : it.t12(), t27 ? it.n27() : it.n12(), qty, it.price(), delivery));
            }
        }
        return out;
    }

    static Line with(Line l, String jan, String pcode, LocalDate delivery) {
        return new Line(l.orderNo(), l.lineNo(), l.store(), l.storeName(), jan, pcode, l.name(), l.qty(), l.price(), delivery);
    }

    static Line item(Line l, int k, int qty) {
        It it = ITEMS[k];
        return new Line(l.orderNo(), l.lineNo(), l.store(), l.storeName(), it.jan(), it.t27(), it.n27(), qty, it.price(), l.delivery());
    }

    static final DateTimeFormatter SLASH = DateTimeFormatter.ofPattern("yyyy/MM/dd");

    static void csv(Path file, List<Line> lines) throws Exception {
        StringBuilder sb = new StringBuilder("発注番号,行番号,発注日,納品先コード,納品先名,JANコード,取引先品番,品名,数量,単価,納品日\r\n");
        for (Line l : lines) {
            sb.append(String.join(",", l.orderNo(), String.valueOf(l.lineNo()), ORDER_DATE.format(SLASH), l.store(), l.storeName(),
                    l.jan(), l.pcode(), l.name(), String.valueOf(l.qty()), String.valueOf(l.price()), l.delivery().format(SLASH))).append("\r\n");
        }
        Files.createDirectories(file.getParent());
        Files.writeString(file, sb, StandardCharsets.UTF_8);
        System.out.println(file + "  " + lines.size() + " lines");
    }

    /** a field padded with spaces to `bytes` bytes (MS932) */
    static byte[] pad(String s, int bytes) {
        byte[] b = s.getBytes(MS932);
        if (b.length > bytes) {
            throw new IllegalArgumentException("too long: " + s + " " + b.length + " > " + bytes);
        }
        byte[] out = new byte[bytes];
        System.arraycopy(b, 0, out, 0, b.length);
        for (int i = b.length; i < bytes; i++) {
            out[i] = ' ';
        }
        return out;
    }

    static void fixed(Path file, List<Line> lines) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        DateTimeFormatter ymd = DateTimeFormatter.BASIC_ISO_DATE;
        for (Line l : lines) {
            ByteArrayOutputStream rec = new ByteArrayOutputStream();
            rec.write(pad("D", 1));
            rec.write(pad(l.orderNo(), 8));
            rec.write(pad(String.format("%02d", l.lineNo()), 2));
            rec.write(pad(ORDER_DATE.format(ymd), 8));
            rec.write(pad(l.delivery().format(ymd), 8));
            rec.write(pad(l.store(), 4));
            rec.write(pad(l.storeName(), 20));
            rec.write(pad(l.jan(), 13));
            rec.write(pad(l.pcode(), 8));
            rec.write(pad(l.name(), 30));
            rec.write(pad(String.format("%05d", l.qty()), 5));
            rec.write(pad(String.format("%07d", l.price()), 7));
            rec.write(pad("", 14));
            if (rec.size() != 128) {
                throw new IllegalStateException("record is " + rec.size() + " bytes");
            }
            out.write(rec.toByteArray());
            out.write(new byte[] {'\r', '\n'});
        }
        Files.createDirectories(file.getParent());
        Files.write(file, out.toByteArray());
        System.out.println(file + "  " + lines.size() + " lines");
    }

    public static void main(String[] args) throws Exception {
        Path p = Path.of(args[0]);
        List<LocalDate> nov12 = weekdays(LocalDate.of(2026, 11, 12), LocalDate.of(2026, 11, 20));
        List<LocalDate> nov13 = weekdays(LocalDate.of(2026, 11, 13), LocalDate.of(2026, 11, 20));
        List<LocalDate> later = weekdays(LocalDate.of(2026, 11, 16), LocalDate.of(2026, 11, 27));
        List<LocalDate> dec = weekdays(LocalDate.of(2026, 12, 2), LocalDate.of(2026, 12, 11));

        // みほんマート 06:40 便：120 行（E01 チェックデジット・E02 品番・E05 納品日 × 2）
        List<Line> a = orders(false, 120, 1105_0640L, "MM261105", nov12, null, 0);
        a.set(17, with(a.get(17), a.get(17).jan().substring(0, 12) + ((a.get(17).jan().charAt(12) - '0' + 3) % 10), a.get(17).pcode(), a.get(17).delivery()));
        a.set(46, with(a.get(46), a.get(46).jan(), "MM-99021", a.get(46).delivery()));
        a.set(71, with(a.get(71), a.get(71).jan(), a.get(71).pcode(), LocalDate.of(2026, 11, 10)));
        a.set(102, with(a.get(102), a.get(102).jan(), a.get(102).pcode(), LocalDate.of(2026, 11, 9)));
        csv(p.resolve("inbox/T0012/ORD20261105-0640.csv"), a);

        // サンプルホームセンター：固定長 60 行（①② と ～ の品名、E02・E05）
        List<Line> b = orders(true, 60, 1105_27L, "271105", nov13, null, 0);
        b.set(1, item(b.get(1), 0, 12));   // 角型①
        b.set(8, item(b.get(8), 4, 6));    // 300～500ml
        b.set(23, with(b.get(23), b.get(23).jan(), "27-00999", b.get(23).delivery()));
        b.set(40, with(b.get(40), b.get(40).jan(), b.get(40).pcode(), LocalDate.of(2026, 11, 10)));
        fixed(p.resolve("inbox/T0027/JUC1105A.DAT"), b);

        // みほんマート 08:00 便：260 行、229 行目から 12 月の納品日（E02・E05）
        List<Line> c = orders(false, 260, 1105_0800L, "MM261105", later, dec, 229);
        for (int i = 0; i < c.size(); i++) { // the order numbers go on from the 06:40 file
            Line l = c.get(i);
            int n = Integer.parseInt(l.orderNo().substring(8)) + 40;
            c.set(i, new Line(String.format("MM261105%04d", n), l.lineNo(), l.store(), l.storeName(), l.jan(), l.pcode(), l.name(), l.qty(), l.price(), l.delivery()));
        }
        c.set(56, with(c.get(56), c.get(56).jan(), "MM-99021", c.get(56).delivery()));
        c.set(142, with(c.get(142), c.get(142).jan(), c.get(142).pcode(), LocalDate.of(2026, 11, 9)));
        csv(p.resolve("inbox/T0012/ORD20261105-0800.csv"), c);

        // test samples
        Path s = p.resolve("src/test/resources/samples");
        List<Line> t = orders(false, 10, 7L, "MM261104", nov12, null, 0);
        t.set(2, with(t.get(2), t.get(2).jan().substring(0, 12) + ((t.get(2).jan().charAt(12) - '0' + 1) % 10), t.get(2).pcode(), t.get(2).delivery()));
        t.set(6, with(t.get(6), t.get(6).jan(), t.get(6).pcode(), LocalDate.of(2026, 11, 9)));
        csv(s.resolve("T0012-sample.csv"), t);
        csv(s.resolve("T0012-december.csv"), orders(false, 150, 12L, "MM261103", later, dec, 121));
        List<Line> f = orders(true, 3, 3L, "271104", nov13, null, 0);
        f.set(0, new Line(f.get(0).orderNo(), 1, "0101", "サンプルＨＣ　北店", ITEMS[5].jan(), ITEMS[5].t27(), ITEMS[5].n27(), 24, ITEMS[5].price(), f.get(0).delivery()));
        f.set(1, new Line(f.get(0).orderNo(), 2, "0101", "サンプルＨＣ　北店", ITEMS[0].jan(), ITEMS[0].t27(), ITEMS[0].n27(), 12, ITEMS[0].price(), f.get(0).delivery()));
        f.set(2, new Line(f.get(0).orderNo(), 3, "0101", "サンプルＨＣ　北店", ITEMS[4].jan(), ITEMS[4].t27(), ITEMS[4].n27(), 6, ITEMS[4].price(), f.get(0).delivery()));
        fixed(s.resolve("T0027-sample.dat"), f);
    }
}
