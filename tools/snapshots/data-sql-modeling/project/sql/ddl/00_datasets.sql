-- データセット（東京リージョン）：raw は元のシステムのまま、stg で整え、int で名寄せ、mart は KPI
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_ec` OPTIONS (location = 'asia-northeast1', description = 'EC 基盤（会員・受注・アプリのカード連携）');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_pos` OPTIONS (location = 'asia-northeast1', description = '店舗のレジ（会員カード・売上）');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.stg` OPTIONS (location = 'asia-northeast1', description = '型・表記ゆれを整えた層');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.int` OPTIONS (location = 'asia-northeast1', description = '中間層（名寄せ）');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.mart` OPTIONS (location = 'asia-northeast1', description = 'KPI（Looker Studio が読む）');
