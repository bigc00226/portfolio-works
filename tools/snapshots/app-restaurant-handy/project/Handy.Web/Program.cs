using Handy.Core;
using Handy.Shared.Services;
using Handy.Web.Components;
using Handy.Web.Data;
using Handy.Web.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddRazorComponents()
    .AddInteractiveServerComponents();

// 店のデータ：SQLite（EF Core）。開発用のデータは database update のときに入る（Data/Seed.cs）
builder.Services.AddDbContextFactory<HandyDb>(o => o
    .UseSqlite(builder.Configuration.GetConnectionString("Handy"))
    .UseSeeding((db, _) => Seed.Run((HandyDb)db)));
builder.Services.AddSingleton(AppClock.From(builder.Configuration["APP_NOW"]));
builder.Services.AddScoped<IHandyStore, DbHandyStore>();
builder.Services.AddScoped<Terminal>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
}

app.UseAntiforgery();

app.MapStaticAssets();

// 端末（MAUI アプリ）向けの API：Web の画面と同じ IHandyStore を使う
var api = app.MapGroup("/api");
api.MapGet("/tables", (IHandyStore s) => s.TablesAsync());
api.MapGet("/checks", (IHandyStore s) => s.OpenChecksAsync());
api.MapGet("/menu", (IHandyStore s) => s.MenuAsync());
api.MapGet("/tables/{no:int}/check", async (int no, IHandyStore s) => await s.CheckAsync(no) is { } c ? Results.Ok(c) : Results.NoContent());
api.MapPost("/tables/{no:int}/seat", (int no, int guests, IHandyStore s) => s.SeatAsync(no, guests));
api.MapPost("/tables/{no:int}/drinks", (int no, IHandyStore s) => s.StartDrinksAsync(no));
api.MapPost("/send", (SendRequest r, IHandyStore s) => s.SendAsync(r.Check, r.Cart, r.Terminal));
api.MapGet("/tables/{no:int}/slips", (int no, IHandyStore s) => s.SlipsAsync(no));
api.MapGet("/now", (IHandyStore s) => s.Now);

app.MapRazorComponents<App>()
    .AddInteractiveServerRenderMode()
    .AddAdditionalAssemblies(typeof(Handy.Shared._Imports).Assembly);

app.Run();
