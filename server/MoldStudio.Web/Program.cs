using Microsoft.AspNetCore.StaticFiles;
using MoldStudio.Web.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllersWithViews();
builder.Services.AddSingleton<AppInfo>();
builder.Services.AddHealthChecks();

var app = builder.Build();
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/error");
    app.UseHsts();
}

// STL data never reaches this server: the browser owns model processing.
app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers["X-Content-Type-Options"] = "nosniff";
    headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    headers["X-Frame-Options"] = "DENY";
    // Manifold's Emscripten/Embind glue generates JavaScript bindings at
    // runtime. Scope string evaluation to the bundled geometry worker only;
    // never permit it in the document or other static scripts.
    var path = context.Request.Path.Value ?? "";
    var isGeometryWorker = path.StartsWith("/studio/assets/geometry.worker-", StringComparison.Ordinal)
        && path.EndsWith(".js", StringComparison.Ordinal);
    var scriptPolicy = isGeometryWorker
        ? "script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; "
        : "script-src 'self' 'wasm-unsafe-eval'; ";
    headers["Content-Security-Policy"] =
        "default-src 'self'; " + scriptPolicy +
        "worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: blob:; connect-src 'self'; " +
        "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";
    await next();
});

var contentTypes = new FileExtensionContentTypeProvider();
contentTypes.Mappings[".wasm"] = "application/wasm";
contentTypes.Mappings[".js"] = "text/javascript";
app.UseStaticFiles(new StaticFileOptions
{
    ContentTypeProvider = contentTypes,
    OnPrepareResponse = ctx =>
    {
        if (ctx.Context.Request.Path.StartsWithSegments("/studio/assets"))
            ctx.Context.Response.Headers.CacheControl = "public,max-age=31536000,immutable";
    }
});

app.UseRouting();
app.MapHealthChecks("/health");
app.MapControllers();
app.MapControllerRoute(name: "default", pattern: "{controller=Home}/{action=Index}/{id?}");
app.Run();
