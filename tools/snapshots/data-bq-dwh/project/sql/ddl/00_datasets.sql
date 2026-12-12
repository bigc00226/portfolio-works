-- データセット（東京リージョン）：raw → stg → mart の 3 層
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_mysql`
  OPTIONS (location = 'asia-northeast1', description = '基幹（MySQL）のダンプをそのまま読み込む層');

CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.stg`
  OPTIONS (location = 'asia-northeast1', description = '型・時刻・状態を整えた中間層');

CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.mart`
  OPTIONS (location = 'asia-northeast1', description = 'レポート・ダッシュボードが読む集計の層');
