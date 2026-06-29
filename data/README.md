# 🗄️ Databases

This folder contains all the resources required to create, populate, and maintain the application's database.

## Folder Structure

The `databases` directory is organized into the following subfolders:

### 📁 `database/`

Contains the SQL scripts required to create the database schema, as well as a backup (dump) of the current database. This backup can be used to restore the database in case of data loss or unexpected issues.

### 📁 `positions/`

Contains the PDF documents describing the required skills and competencies for each position within the company. These files are uploaded to **SharePoint** and referenced by the application.

### 📁 `scripts/`

Contains the scripts used to import and transform data from the Excel files into the database.

### 📁 `excels/`

Contains the original Excel files provided by the **HR (Human Resources)** department. These files serve as the source data for populating the database.

> **Note:** The contents of this directory are intended to simplify database setup, maintenance, and data recovery.