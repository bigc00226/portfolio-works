package com.example.edi;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** テスト用の PostgreSQL：PGlite（メモリ上）を pglite-server で起動する（テストの JVM が終わると止まる） */
@SpringBootTest
@ActiveProfiles("test")
public abstract class TestDatabase {

    private static String url;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", TestDatabase::url);
    }

    static synchronized String url() {
        if (url == null) {
            int port = freePort();
            try {
                Process server = new ProcessBuilder("node", "node_modules/@electric-sql/pglite-socket/dist/scripts/server.js",
                        "--port=" + port, "--max-connections=8").redirectErrorStream(true).start();
                Runtime.getRuntime().addShutdownHook(new Thread(server::destroyForcibly));
                BufferedReader out = new BufferedReader(new InputStreamReader(server.getInputStream(), StandardCharsets.UTF_8));
                for (String line; (line = out.readLine()) != null && !line.contains("listening");) {
                    // 起動を待つ
                }
                Thread drain = new Thread(() -> out.lines().forEach(l -> { }));
                drain.setDaemon(true);
                drain.start();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
            url = "jdbc:postgresql://localhost:" + port + "/postgres?preferQueryMode=simple&sslmode=disable&gssEncMode=disable";
        }
        return url;
    }

    /** 4722〜4729 の空いているポート */
    private static int freePort() {
        for (int port = 4722; port <= 4729; port++) {
            try (ServerSocket s = new ServerSocket(port)) {
                return port;
            } catch (IOException busy) {
                // 次へ
            }
        }
        throw new IllegalStateException("4722〜4729 に空いているポートがありません");
    }
}
