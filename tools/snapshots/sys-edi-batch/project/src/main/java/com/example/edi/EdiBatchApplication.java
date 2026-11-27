package com.example.edi;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;

/**
 * 取引先からの受注データの取込バッチ。
 * <pre>
 *   java -jar target\edi-batch.jar import inbox\T0012\ORD20261105-0640.csv   受注データを取り込む（フォルダー名が取引先コード）
 *   java -jar target\edi-batch.jar calendar 2026-12                          営業日カレンダーを 1 か月分登録する
 *   java -jar target\edi-batch.jar admin                                     管理画面（ジョブの実行履歴・エラー行）
 * </pre>
 */
@SpringBootApplication
public class EdiBatchApplication {

    public static void main(String[] args) {
        boolean admin = args.length > 0 && args[0].equals("admin");
        SpringApplication app = new SpringApplication(EdiBatchApplication.class);
        app.setWebApplicationType(admin ? WebApplicationType.SERVLET : WebApplicationType.NONE);
        ConfigurableApplicationContext context = app.run(args);
        if (!admin) {
            System.exit(SpringApplication.exit(context));
        }
    }
}
