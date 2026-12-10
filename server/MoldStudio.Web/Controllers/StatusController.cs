using Microsoft.AspNetCore.Mvc;
using MoldStudio.Web.Services;

namespace MoldStudio.Web.Controllers;

[ApiController]
[Route("api/status")]
public sealed class StatusController(AppInfo info) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Get() => Ok(new
    {
        name = info.Name,
        version = info.Version,
        architecture = "ASP.NET Core MVC",
        geometryProcessing = "browser-local",
        databaseEnabled = false,
        accountsEnabled = false
    });
}
