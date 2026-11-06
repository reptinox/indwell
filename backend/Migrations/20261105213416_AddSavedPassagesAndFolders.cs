using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class AddSavedPassagesAndFolders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SavedPassages",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Book = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    StartChapter = table.Column<int>(type: "integer", nullable: false),
                    StartVerse = table.Column<int>(type: "integer", nullable: false),
                    EndChapter = table.Column<int>(type: "integer", nullable: false),
                    EndVerse = table.Column<int>(type: "integer", nullable: false),
                    Translation = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedPassages", x => x.Id);
                    table.UniqueConstraint("AK_SavedPassages_UserId_Id", x => new { x.UserId, x.Id });
                    table.ForeignKey(
                        name: "FK_SavedPassages_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "VerseFolders",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Color = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VerseFolders", x => x.Id);
                    table.UniqueConstraint("AK_VerseFolders_UserId_Id", x => new { x.UserId, x.Id });
                    table.ForeignKey(
                        name: "FK_VerseFolders_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SavedPassageFolders",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    SavedPassageId = table.Column<int>(type: "integer", nullable: false),
                    VerseFolderId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedPassageFolders", x => new { x.UserId, x.SavedPassageId, x.VerseFolderId });
                    table.ForeignKey(
                        name: "FK_SavedPassageFolders_SavedPassages_UserId_SavedPassageId",
                        columns: x => new { x.UserId, x.SavedPassageId },
                        principalTable: "SavedPassages",
                        principalColumns: new[] { "UserId", "Id" },
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SavedPassageFolders_VerseFolders_UserId_VerseFolderId",
                        columns: x => new { x.UserId, x.VerseFolderId },
                        principalTable: "VerseFolders",
                        principalColumns: new[] { "UserId", "Id" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SavedPassageFolders_UserId_VerseFolderId",
                table: "SavedPassageFolders",
                columns: new[] { "UserId", "VerseFolderId" });

            migrationBuilder.CreateIndex(
                name: "IX_SavedPassages_UserId_Book_StartChapter_StartVerse_EndChapte~",
                table: "SavedPassages",
                columns: new[] { "UserId", "Book", "StartChapter", "StartVerse", "EndChapter", "EndVerse", "Translation" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_VerseFolders_UserId",
                table: "VerseFolders",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SavedPassageFolders");

            migrationBuilder.DropTable(
                name: "SavedPassages");

            migrationBuilder.DropTable(
                name: "VerseFolders");
        }
    }
}
