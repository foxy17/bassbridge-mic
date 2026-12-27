// Codes made by older versions of BassBridge open the start page instead of the microphone page.
if (/^#[\w-]{74}$/.test(location.hash)) location.replace(`mic/${location.hash}`);
