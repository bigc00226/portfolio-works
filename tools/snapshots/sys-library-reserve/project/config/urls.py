from django.contrib import admin
from django.contrib.auth import views as auth_views
from django.urls import path

from library import views
from library.forms import PatronLoginForm

urlpatterns = [
    path("admin/", admin.site.urls),
    path(
        "accounts/login/",
        auth_views.LoginView.as_view(template_name="library/login.html", authentication_form=PatronLoginForm),
        name="login",
    ),
    path("accounts/logout/", auth_views.LogoutView.as_view(), name="logout"),
    path("mypage/", views.mypage, name="mypage"),
    path("api/returns", views.api_return, name="api_return"),
]
