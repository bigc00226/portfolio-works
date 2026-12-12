-- データセット（東京リージョン）：raw_ec は個人情報の列にポリシータグ、pii は個人情報を扱う人とパイプラインだけ、share は分析用
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.raw_ec` OPTIONS (location = 'asia-northeast1', description = 'EC 基盤（個人情報の列はポリシータグで制限）');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.pii` OPTIONS (location = 'asia-northeast1', description = '個人情報（pii-readers とパイプラインだけ）');
CREATE SCHEMA IF NOT EXISTS `mihon-dwh-dev.share` OPTIONS (location = 'asia-northeast1', description = '分析用（個人を特定できる値を置かない）');
