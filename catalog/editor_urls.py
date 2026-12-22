from django.contrib.auth.views import LoginView, LogoutView
from django.urls import path

from . import editor

urlpatterns = [
    path(
        "login/",
        LoginView.as_view(
            template_name="editor/account.html", authentication_form=editor.SignInForm
        ),
        name="login",
    ),
    path(
        "password/",
        editor.ChangePasswordView.as_view(
            form_class=editor.ChangePasswordForm,
            template_name="editor/account.html",
            extra_context={"change": True},
            success_url="/contribute/",
        ),
        name="password",
    ),
    path("logout/", LogoutView.as_view(next_page="/"), name="logout"),
    path("register/", editor.register, name="register"),
    path("contribute/", editor.contribute, name="contribute"),
    path("review/", editor.review, name="review"),
    path("proposals/<uuid:pk>/", editor.proposal, name="proposal"),
    path("uploads/<uuid:pk>/", editor.image, name="contribution_image"),
]
