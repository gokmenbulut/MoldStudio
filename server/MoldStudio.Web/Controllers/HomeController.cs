using Microsoft.AspNetCore.Mvc;
using MoldStudio.Web.Services;
using MoldStudio.Web.ViewModels;

namespace MoldStudio.Web.Controllers;

public sealed class HomeController(AppInfo info) : Controller
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Index() => View(new WorkspaceViewModel(info.Version));

    [Route("/error")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Error() => Problem(
        title: "MoldStudio could not process this request.",
        statusCode: StatusCodes.Status500InternalServerError);
}
