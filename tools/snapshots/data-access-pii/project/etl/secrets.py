"""秘密の値は Secret Manager から読む（ローカルでは .env の SECRET_ で始まる変数）"""
import os


def get_secret(name: str, project: str = "mihon-dwh-dev") -> str:
    local = os.environ.get("SECRET_" + name.upper().replace("-", "_"))
    if local is not None:
        return local
    from google.cloud import secretmanager

    client = secretmanager.SecretManagerServiceClient()
    path = f"projects/{project}/secrets/{name}/versions/latest"
    return client.access_secret_version(name=path).payload.data.decode("utf-8")
