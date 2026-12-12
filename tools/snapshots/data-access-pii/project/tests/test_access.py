"""権限と個人情報の決まり（tools/check_access.py）と、主な「できる・できない」"""
import check_access
from iam import grants, load


def test_rules():
    b, _ = load()
    assert list(check_access.check_roles(b)) == []
    assert list(check_access.check_tags()) == []
    assert list(check_access.check_share()) == []


def test_least_privilege():
    b, roles = load()
    can = lambda who, perm, res: bool(grants(b, roles, who, perm, res))  # noqa: E731
    assert can("etl-runner", "bigquery.jobs.create", "project")
    assert can("etl-runner", "bigquery.tables.updateData", "table:raw_ec.orders")
    assert not can("etl-runner", "bigquery.datasets.delete", "dataset:raw_ec")
    assert not can("etl-runner", "bigquery.tables.getData", "table:share.members")
    assert can("etl-runner", "secretmanager.versions.access", "secret:mysql-etl-password")
    assert not can("analysts", "datacatalog.categories.fineGrainedGet", "policytag:pii-high")
