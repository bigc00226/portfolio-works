using Handy.Core;

namespace Handy.Web.Data;

/// <summary>開発用のデータ（居酒屋みほん・架空）。dotnet ef database update のときに入る（UseSeeding）</summary>
public static class Seed
{
    static DateTime At(int h, int m) => new(2026, 11, 12, h, m, 0);

    public static void Run(HandyDb db)
    {
        if (db.Menu.Any()) return;
        var sort = 0;
        MenuItem M(string code, string name, string cat, int price, Station st) => new() { Code = code, Name = name, Category = cat, Price = price, Station = st, Sort = ++sort };
        MenuItem[] menu =
        [
            M("C01", "昼宴会コース", "コース", 3_980, Station.Kitchen),
            M("N90", "飲み放題 90 分", "飲み放題", 1_800, Station.Drink),
            M("F01", "唐揚げ", "フード", 680, Station.Kitchen),
            M("F02", "だし巻き玉子", "フード", 580, Station.Kitchen),
            M("F03", "枝豆", "フード", 380, Station.Kitchen),
            M("F04", "刺身三点盛り", "フード", 1_280, Station.Kitchen),
            M("F05", "日替わり定食", "フード", 980, Station.Kitchen),
            M("D01", "生ビール", "ドリンク", 580, Station.Drink),
            M("D02", "ハイボール", "ドリンク", 480, Station.Drink),
            M("D03", "レモンサワー", "ドリンク", 450, Station.Drink),
            M("D04", "烏龍茶", "ドリンク", 300, Station.Drink),
        ];
        db.Menu.AddRange(menu);
        db.Tables.AddRange(
            new DiningTable { No = 1, Name = "卓 1", Seats = 4 }, new DiningTable { No = 2, Name = "卓 2", Seats = 4 },
            new DiningTable { No = 3, Name = "卓 3", Seats = 4 }, new DiningTable { No = 4, Name = "卓 4", Seats = 4 },
            new DiningTable { No = 5, Name = "卓 5", Seats = 2 }, new DiningTable { No = 6, Name = "座敷 6", Seats = 10 });

        OrderLine L(string code, int qty, int h, int m)
        {
            var x = menu.Single(i => i.Code == code);
            return new OrderLine { Code = code, Name = x.Name, Category = x.Category, Qty = qty, Price = x.Price, Station = x.Station, OrderedAt = At(h, m), Terminal = "端末 1" };
        }
        db.Checks.AddRange(
            // 昼宴会（8 名）：コースと飲み放題は予約の準備で 11:20 に入力、着席 11:40、乾杯（飲み放題の開始）は 11:45
            new Check { TableNo = 6, Guests = 8, SeatedAt = At(11, 40), DrinksStartedAt = At(11, 45), Lines = [L("C01", 8, 11, 20), L("N90", 8, 11, 20), L("F04", 1, 11, 50)] },
            new Check { TableNo = 2, Guests = 2, SeatedAt = At(11, 32), Lines = [L("F05", 2, 11, 34), L("D04", 1, 11, 34)] },
            new Check { TableNo = 3, Guests = 3, SeatedAt = At(11, 48), Lines = [L("D01", 3, 11, 49), L("F01", 1, 11, 49)] });
        db.SaveChanges();
    }
}
