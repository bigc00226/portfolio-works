using Handy.Core;
using Handy.Services;
using Handy.Shared.Services;
using Microsoft.Extensions.Logging;

namespace Handy;

public static class MauiProgram
{
    public static MauiApp CreateMauiApp()
    {
        var builder = MauiApp.CreateBuilder();
        builder
            .UseMauiApp<App>()
            .ConfigureFonts(fonts =>
            {
                fonts.AddFont("OpenSans-Regular.ttf", "OpenSansRegular");
            });

        builder.Services.AddMauiBlazorWebView();

        // 店のサーバー（Handy.Web）。Android エミュレーターからは 10.0.2.2、店の端末は店内 LAN のアドレス
        builder.Services.AddSingleton(new HttpClient { BaseAddress = new Uri("http://10.0.2.2:4731/") });
        builder.Services.AddSingleton<IHandyStore, ApiHandyStore>();
        builder.Services.AddSingleton<Terminal>();

#if DEBUG
        builder.Services.AddBlazorWebViewDeveloperTools();
        builder.Logging.AddDebug();
#endif

        return builder.Build();
    }
}
