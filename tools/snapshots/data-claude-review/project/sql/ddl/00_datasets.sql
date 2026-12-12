-- データセット（東京リージョン）：raw_pos は店舗のレジ（POS）から毎朝連携、mart は分析・ダッシュボード用
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_pos` OPTIONS (location = 'asia-northeast1', description = '店舗のレジ（POS）');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.mart` OPTIONS (location = 'asia-northeast1', description = '分析・ダッシュボード用');
