-- マスタ：取引先・自社の商品・取引先品番の変換表・営業日カレンダー
CREATE TABLE partners (
    code          varchar(10) PRIMARY KEY,   -- 取引先コード
    name          text        NOT NULL,
    file_format   varchar(10) NOT NULL,      -- CSV / FIXED
    transit_days  integer     NOT NULL       -- 出荷から納品までの日数（営業日）
);

CREATE TABLE items (
    item_code  varchar(10) PRIMARY KEY,      -- 自社品番
    jan        char(13)    NOT NULL UNIQUE,
    name       text        NOT NULL,
    lead_days  integer     NOT NULL          -- 受注から出荷までの日数（営業日）
);

CREATE TABLE item_map (                     -- 取引先品番 → 自社品番
    partner_code       varchar(10) NOT NULL REFERENCES partners,
    partner_item_code  varchar(20) NOT NULL,
    item_code          varchar(10) NOT NULL REFERENCES items,
    PRIMARY KEY (partner_code, partner_item_code)
);

CREATE TABLE business_calendar (            -- 営業日カレンダー（月ごとに登録する）
    day   date    PRIMARY KEY,
    open  boolean NOT NULL,
    note  text
);

-- 受信したファイル・受注明細・エラー行
CREATE TABLE received_files (
    id            bigserial   PRIMARY KEY,
    partner_code  varchar(10) NOT NULL REFERENCES partners,
    file_name     text        NOT NULL,
    sha256        char(64)    NOT NULL UNIQUE,  -- 同じ内容のファイルを見分ける
    status        varchar(10) NOT NULL          -- IMPORTING / IMPORTED / FAILED
);

CREATE TABLE order_lines (
    id                 bigserial   PRIMARY KEY,
    file_id            bigint      NOT NULL REFERENCES received_files,
    record_no          integer     NOT NULL,     -- ファイルの何行目か
    partner_code       varchar(10) NOT NULL,
    order_no           varchar(20) NOT NULL,     -- 取引先の発注番号
    line_no            integer     NOT NULL,
    order_date         date        NOT NULL,
    ship_to_code       varchar(10) NOT NULL,
    ship_to_name       text        NOT NULL,
    jan                char(13)    NOT NULL,
    partner_item_code  varchar(20) NOT NULL,
    item_code          varchar(10) NOT NULL REFERENCES items,
    item_name          text        NOT NULL,     -- 取引先が送ってきた品名
    qty                integer     NOT NULL,
    unit_price         integer     NOT NULL,
    delivery_date      date        NOT NULL,     -- 納品日（取引先の指定）
    ship_date          date        NOT NULL      -- 出荷予定日
);

CREATE TABLE import_errors (
    id         bigserial   PRIMARY KEY,
    file_id    bigint      NOT NULL REFERENCES received_files,
    record_no  integer     NOT NULL,
    order_no   varchar(20),
    line_no    integer,
    code       varchar(4)  NOT NULL,
    message    text        NOT NULL,
    raw        text                              -- 読めなかった行は、そのまま
);
