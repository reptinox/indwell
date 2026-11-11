using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class AddMemorizationPassageRelationship : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddForeignKey(
                name: "FK_MemorizationProgresses_SavedPassages_UserId_SavedPassageId",
                table: "MemorizationProgresses",
                columns: new[] { "UserId", "SavedPassageId" },
                principalTable: "SavedPassages",
                principalColumns: new[] { "UserId", "Id" },
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MemorizationProgresses_SavedPassages_UserId_SavedPassageId",
                table: "MemorizationProgresses");
        }
    }
}
