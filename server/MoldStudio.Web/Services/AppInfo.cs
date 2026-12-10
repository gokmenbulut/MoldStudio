using System.Reflection;

namespace MoldStudio.Web.Services;

public sealed class AppInfo
{
    public string Name => "MoldStudio";
    public string Version { get; } =
        (typeof(AppInfo).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
        ?? "development").Split('+')[0];
}
