using Microsoft.EntityFrameworkCore;
using SeisanPlan.Web.Components;
using SeisanPlan.Web.Data;
using SeisanPlan.Web.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddRazorComponents()
    .AddInteractiveServerComponents();

// SQLite（EF Core）。開発用のデータは database update のときに入る（Data/Seed.cs）
builder.Services.AddDbContextFactory<PlanDb>(o => o
    .UseSqlite(builder.Configuration.GetConnectionString("Plan"))
    .UseSeeding((db, _) => Seed.Run((PlanDb)db)));

// 計画の「いま」（APP_NOW があればその時刻）
builder.Services.AddSingleton(AppClock.From(builder.Configuration["APP_NOW"]));
builder.Services.AddScoped<PlanService>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
}
app.UseStatusCodePagesWithReExecute("/not-found", createScopeForStatusCodePages: true);
app.UseAntiforgery();

app.MapStaticAssets();
app.MapRazorComponents<App>()
    .AddInteractiveServerRenderMode();

app.Run();
