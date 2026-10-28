namespace Indwell.Models;

public record ReminderPreferencesRequest(
    bool Enabled,
    string Mode,
    List<string> SpecificTimes,
    int RemindersPerDay
);