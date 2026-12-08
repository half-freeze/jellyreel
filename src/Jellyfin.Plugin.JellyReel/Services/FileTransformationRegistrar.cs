using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.JellyReel.Services;

/// <summary>
/// At server start, asks the File Transformation plugin to add JellyReel's script tag to
/// Jellyfin's index.html. Nothing on disk is changed: File Transformation edits the page
/// in memory as it is sent to each app.
/// </summary>
public class FileTransformationRegistrar : IHostedService
{
    private const string TransformationId = "6d1f6b0e-3a3c-4d5f-9b7e-2f0a8c1e7a11";
    private readonly ILogger<FileTransformationRegistrar> _logger;

    public FileTransformationRegistrar(ILogger<FileTransformationRegistrar> logger)
    {
        _logger = logger;
    }

    /// <inheritdoc />
    public Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            Register();
        }
        catch (Exception ex)
        {
            // Never let JellyReel stop Jellyfin from starting.
            _logger.LogError(ex, "JellyReel: could not register with File Transformation. JellyReel will not appear in the apps.");
        }

        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private void Register()
    {
        Assembly? ftAssembly = AssemblyLoadContext.All
            .SelectMany(context => context.Assemblies)
            .FirstOrDefault(asm => asm.FullName?.Contains(".FileTransformation", StringComparison.Ordinal) ?? false);

        if (ftAssembly is null)
        {
            _logger.LogWarning("JellyReel: the File Transformation plugin is not installed or not active. Install it from the plugin catalog, then restart Jellyfin.");
            return;
        }

        Type? pluginInterface = ftAssembly.GetType("Jellyfin.Plugin.FileTransformation.PluginInterface");
        MethodInfo? registerMethod = pluginInterface?.GetMethod("RegisterTransformation");
        if (registerMethod is null)
        {
            _logger.LogWarning("JellyReel: this File Transformation version has no RegisterTransformation method. Update File Transformation.");
            return;
        }

        string json = JsonSerializer.Serialize(new Dictionary<string, string>
        {
            ["id"] = TransformationId,
            // Must be exactly "index.html", the same text other plugins (Jellyfin Enhanced, Home Screen
            // Sections) use. File Transformation groups changes by this text and runs only ONE group per
            // file, preferring an exact name match; any other pattern is skipped for index.html
            // whenever another plugin already uses "index.html" (0.5.x bug: nothing loaded).
            // The pattern also matches page files such as "...-index-html.<hash>.chunk.js";
            // IndexHtmlTransform leaves anything that is not an HTML page untouched (0.4.0 bug).
            ["fileNamePattern"] = "index.html",
            ["callbackAssembly"] = typeof(IndexHtmlTransform).Assembly.FullName ?? string.Empty,
            ["callbackClass"] = typeof(IndexHtmlTransform).FullName ?? string.Empty,
            ["callbackMethod"] = nameof(IndexHtmlTransform.Transform)
        });

        // File Transformation's parameter type differs between versions (a Newtonsoft JObject in some,
        // a plain object in others). Build the payload in whatever type it asks for, without
        // referencing that type directly.
        Type parameterType = registerMethod.GetParameters()[0].ParameterType;
        object? payload;
        MethodInfo? parse = parameterType.GetMethod("Parse", BindingFlags.Public | BindingFlags.Static, new[] { typeof(string) });
        if (parse is not null)
        {
            payload = parse.Invoke(null, new object[] { json });
        }
        else if (parameterType == typeof(string))
        {
            payload = json;
        }
        else
        {
            payload = JsonSerializer.Deserialize(json, parameterType);
        }

        registerMethod.Invoke(null, new[] { payload });
        _logger.LogInformation("JellyReel {Version}: registered with File Transformation.", Plugin.VersionText);
    }
}
