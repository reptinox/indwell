using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class AddScriptureCache : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ScriptureCaches",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Book = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    StartChapter = table.Column<int>(type: "integer", nullable: false),
                    StartVerse = table.Column<int>(type: "integer", nullable: false),
                    EndChapter = table.Column<int>(type: "integer", nullable: false),
                    EndVerse = table.Column<int>(type: "integer", nullable: false),
                    Translation = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Text = table.Column<string>(type: "text", nullable: false),
                    FetchedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScriptureCaches", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ScriptureCaches_Book_StartChapter_StartVerse_EndChapter_End~",
                table: "ScriptureCaches",
                columns: new[] { "Book", "StartChapter", "StartVerse", "EndChapter", "EndVerse", "Translation" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ScriptureCaches");
        }
    }
}
