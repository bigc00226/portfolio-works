from django import forms
from django.contrib.auth.forms import AuthenticationForm


class PatronLoginForm(AuthenticationForm):
    """マイページのログイン（利用者番号とパスワード）"""

    username = forms.CharField(label="利用者番号", max_length=12)
    password = forms.CharField(label="パスワード", strip=False, widget=forms.PasswordInput)
