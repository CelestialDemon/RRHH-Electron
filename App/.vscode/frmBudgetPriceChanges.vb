Imports System.Globalization
Imports MySql.Data.MySqlClient
Imports Org.BouncyCastle.Asn1.Cmp

Public Class FrmBudgetPriceChanges
    Const ComillaSimple = "'"
    Dim ActiveFilters(10) As String
    Dim RowId As Int16
    Dim ColumnId As Int16
    Dim dtBudgetPriceChanges As New DataTable
    Dim dtBudgetScenarios As New DataTable
    Dim IdBudget As String
    Dim OldBudgetScenarioIndex As Integer
    Dim conString As String = ""
    Const Coma = ","
    Private Sub LoadBudgetScenarios()
        Dim conString As String = ""
        Using con As New MySqlConnection(conString)
            Using cmd As New MySqlCommand("SELECT IdBudget, BudgetScenarios.Name as Version, FromDate AS 'From Date', BudgetScenarios.IdStatusType, CreationDate, StatusType.Name AS Status " _
                                            & " FROM BudgetScenarios " _
                                            & " INNER JOIN StatusType " _
                                                & " ON StatusType.IdStatusType = BudgetScenarios.IdStatusType ", con)
                cmd.CommandType = CommandType.Text
                Using sda As New MySqlDataAdapter(cmd)
                    dtBudgetScenarios.Clear()
                    cbBudgetScenarios.Items.Clear()
                    sda.Fill(dtBudgetScenarios)
                    For i = 0 To dtBudgetScenarios.Rows.Count - 1
                        Dim row As DataRow = dtBudgetScenarios.Rows(i)
                        cbBudgetScenarios.Items.Add(row("IdBudget") & " " & row("Version"))
                    Next
                End Using
            End Using
        End Using
    End Sub
    Private Sub FrmBudgetPriceChanges_Load(sender As Object, e As EventArgs) Handles Me.Load
        LoadBudgetScenarios()
    End Sub

    Private Sub get_dtBudgetPriceChanges(IdBudget As String)
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT  BudgetPriceChanges.IdBudgetPriceChanges, BudgetPriceChanges.IdDeftaParts AS IdDeftaParts, CompanyCode, CustomerPlantCode, CustomerPlantName, ProductCode, ProductName, " _
                                                        & "CustomerProductCode, BudgetPriceChanges.IdPriceChangesType AS IdPriceChangesType , Type, FromDate, ToDate, Amount, Percent, Notes " _
                                                & " FROM BudgetPriceChanges " _
                                                & " INNER JOIN DeftaParts " _
                                                        & " ON DeftaParts.IdDeftaParts = BudgetPriceChanges.IdDeftaParts " _
                                                & " INNER JOIN PriceChangesType " _
                                                        & " ON PriceChangesType.IdPriceChangesType = BudgetPriceChanges.IdPriceChangesType " _
                                                & " WHERE BudgetPriceChanges.IdBudget = " & IdBudget, con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtBudgetPriceChanges.Clear()
                        sda.Fill(dtBudgetPriceChanges)
                    End Using
                End Using
            End Using
            If (dtBudgetPriceChanges.Rows.Count > 0) Then
                dgvBudgetPriceChanges.DataSource = dtBudgetPriceChanges
                FormatCells_dgvPriceChanges()
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub FormatCells_dgvPriceChanges()
        dgvBudgetPriceChanges.ClipboardCopyMode = DataGridViewClipboardCopyMode.EnableWithAutoHeaderText
        For Each col As DataGridViewColumn In dgvBudgetPriceChanges.Columns
            If col.Name Like "*Amount*" Then
                col.DefaultCellStyle.Format = "C6"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If col.Name Like "*Percent*" Then
                col.DefaultCellStyle.Format = "N2"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If Not col.Name Like "*Percent*" And Not col.Name Like "*Amount*" And Not col.Name Like "*Date*" And Not col.Name Like "*Notes*" Then
                col.ReadOnly = True
            End If
            If col.Name Like "*IdBudgetPriceChanges*" Then
                col.Visible = False
            End If
        Next
    End Sub
    Private Sub NumericTextBox_Keypress(ByVal sender As Object, ByVal e As System.Windows.Forms.KeyPressEventArgs)
        ' Obtener caracter  
        Dim caracter As Char = e.KeyChar

        ' comprobar si el caracter es un número o el retroceso  
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "," OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "." OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "." Then
                e.KeyChar = ","
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If

    End Sub

    Private Sub DateTextBox_KeyPress(ByVal sender As Object, ByVal e As System.Windows.Forms.KeyPressEventArgs)
        If Char.IsDigit(e.KeyChar) OrElse e.KeyChar = "." OrElse e.KeyChar = Chr(8) OrElse e.KeyChar = "/" OrElse e.KeyChar = "-" Then ' Chr(8) es Backspace
            ' Si se presiona el punto, lo reemplazamos por una coma
            If e.KeyChar = "-" Or e.KeyChar = "." Then
                e.KeyChar = "/"
            End If
            ' Si no es un dígito, la coma o el retroceso, lo ignoramos
        Else
            e.Handled = True ' No mostrar el carácter
        End If
    End Sub
    Private Sub dgvPriceChanges_EditingControlShowing(sender As Object, e As DataGridViewEditingControlShowingEventArgs) Handles dgvBudgetPriceChanges.EditingControlShowing
        ' Solo debemos editar la columna Price
        If dgvBudgetPriceChanges.CurrentCell.ColumnIndex = dgvBudgetPriceChanges.Columns("Amount").Index Or
            dgvBudgetPriceChanges.CurrentCell.ColumnIndex = dgvBudgetPriceChanges.Columns("Percent").Index Then
            'Vinculamos un nuevo campo de texto donde podremos controlar las teclas pulsadas para eviatar errores
            Dim NumericTextBox As System.Windows.Forms.TextBox = TryCast(e.Control, System.Windows.Forms.TextBox)

            If NumericTextBox IsNot Nothing Then
                ' Quitamos el Handles primero para evitar duplidados
                RemoveHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
                AddHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
            End If

        End If
        If dgvBudgetPriceChanges.CurrentCell.ColumnIndex = dgvBudgetPriceChanges.Columns("FromDate").Index Or
            dgvBudgetPriceChanges.CurrentCell.ColumnIndex = dgvBudgetPriceChanges.Columns("ToDate").Index Then
            'Vinculamos un nuevo campo de texto donde podremos controlar las teclas pulsadas para eviatar errores
            Dim DateTextBox As System.Windows.Forms.TextBox = TryCast(e.Control, System.Windows.Forms.TextBox)

            If DateTextBox IsNot Nothing Then
                ' Quitamos el Handles primero para evitar duplidados
                RemoveHandler DateTextBox.KeyPress, AddressOf DateTextBox_KeyPress
                AddHandler DateTextBox.KeyPress, AddressOf DateTextBox_KeyPress
            End If

        End If
    End Sub

    Private Sub bttSearch_Click(sender As Object, e As EventArgs) Handles bttSearch.Click

        Dim FindCell As Boolean = False

        'Mirar si el valor esta en la fila seleccionada, si esta buscar despues
        If (txtSearch.Text <> "" And dgvBudgetPriceChanges.CurrentRow IsNot Nothing) Then
            Dim InitialRow As Int16 = dgvBudgetPriceChanges.CurrentRow.Index
            'Buscamos por debajo de la fila seleccionada
            For i = InitialRow + 1 To dgvBudgetPriceChanges.RowCount - 1
                Dim Row As DataGridViewRow = dgvBudgetPriceChanges.Rows(i)
                For Each Cell As DataGridViewCell In Row.Cells
                    If Cell.Value IsNot Nothing Then
                        If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                            FindCell = True
                            dgvBudgetPriceChanges.CurrentCell = Cell
                            Exit For
                        End If
                    End If

                Next
                If (FindCell) Then
                    Exit For
                End If
            Next
            'Si no hemo encontrado nada buscamos por encima de la fila seleccionanda
            If (FindCell = False) Then
                For i = 0 To InitialRow
                    Dim Row As DataGridViewRow = dgvBudgetPriceChanges.Rows(i)
                    For Each Cell As DataGridViewCell In Row.Cells
                        If Cell.Value IsNot Nothing Then
                            If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                                FindCell = True
                                dgvBudgetPriceChanges.CurrentCell = Cell
                                Exit For
                            End If
                        End If
                    Next
                    If (FindCell) Then
                        Exit For
                    End If
                Next
            End If

        End If


    End Sub

    Private Sub dgvPriceChanges_CellFormatting(sender As Object, e As DataGridViewCellFormattingEventArgs) Handles dgvBudgetPriceChanges.CellFormatting
        If e.RowIndex >= 0 AndAlso e.Value IsNot Nothing Then
            ' Formato para una columna específica por nombre
            If dgvBudgetPriceChanges.Columns(e.ColumnIndex).Name = "IdPriceChangesType" And e.Value IsNot DBNull.Value Then
                Select Case dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("IdPriceChangesType").Value
                    Case 1 'LTA
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.CornflowerBlue
                    Case 2 ' PriceError
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.OrangeRed
                    Case 3 ' RM
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.LawnGreen
                    Case 4 ' Technical Modification
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.Orchid
                    Case 5 ' Token
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.LightYellow
                    Case 6 ' Token 1
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.LightGoldenrodYellow
                    Case 6 ' Token 2
                        dgvBudgetPriceChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.Yellow
                End Select
            End If
        End If
    End Sub

    Private Sub cbBudgetScenarios_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbBudgetScenarios.SelectedIndexChanged
        Dim Answer As Int16
        If dtBudgetPriceChanges.Rows.Count > 0 Or dtBudgetPriceChanges.Rows.Count > 0 Then
            ' Answer = CheckChangesToSave()
        End If
        Select Case Answer
            Case 2 'Se ha cancelado el proceso de cambio por el usuario al haber cambios pendientes
                RemoveHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                cbBudgetScenarios.SelectedIndex = OldBudgetScenarioIndex
                AddHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                Return
            Case 6 'El usuario quiere grabar los cambios
                'Intentamos grabar los cambios
                ' Dim RecordsSaved As Boolean = SaveChangesOnBudgetQty()
                'If (RecordsSaved) Then
                ' RecordsSaved = SaveChangesOnBudgetPrice()
                ' End If
                'Si no lo conseguimos cancelamos el proceso
                'If (RecordsSaved = False) Then
                ' MsgBox("The changes could not be saved. Process canceled.", MessageBoxIcon.Error)
                ''RemoveHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                'cbBudgetScenarios.SelectedIndex = OldBudgetScenarioIndex
                ' AddHandler cbBudgetScenarios.SelectedIndexChanged, AddressOf cbBudgetScenarios_SelectedIndexChanged
                ' End If



        End Select
        OldBudgetScenarioIndex = cbBudgetScenarios.SelectedIndex
        IdBudget = cbBudgetScenarios.SelectedItem
        IdBudget = IdBudget.Substring(0, InStr(IdBudget, " ") - 1)
        get_dtBudgetPriceChanges(IdBudget)
        ActivateControls(IdBudget)

        If (dtBudgetPriceChanges.Rows.Count > 0) Then
            dgvBudgetPriceChanges.DataSource = dtBudgetPriceChanges
        End If
    End Sub
    Private Sub ActivateControls(IdBudget As Integer)
        Dim row() As DataRow = dtBudgetScenarios.Select("IdBudget = " & IdBudget)
        If (row.Length > 0) Then
            lblStatus.Text = row(0)("Status")
            Select Case row(0)("Status")
                Case "OPEN"
                    bttAdd.Enabled = True
                    bttDelete.Enabled = True
                    lblStatus.ForeColor = Color.Blue
                    dgvBudgetPriceChanges.ReadOnly = False
                Case "CLOSE"
                    lblStatus.ForeColor = Color.Red
                    bttAdd.Enabled = False
                    bttDelete.Enabled = False
                    dgvBudgetPriceChanges.ReadOnly = True
                Case Else

            End Select
        End If
    End Sub
    Private Sub bttRefresh_Click(sender As Object, e As EventArgs) Handles bttRefresh.Click
        If (cbBudgetScenarios.SelectedIndex <> -1) Then
            Dim ActiveCell = dgvBudgetPriceChanges.CurrentCell.RowIndex
            cbBudgetScenarios_SelectedIndexChanged(sender, e)
            dgvBudgetPriceChanges.CurrentCell = dgvBudgetPriceChanges.Rows(ActiveCell).Cells("ProductCode")
        End If
    End Sub
    Private Sub MenuClick(sender As Object, e As ToolStripItemClickedEventArgs)
        Select Case e.ClickedItem.Name.ToString
            Case "Filter"
                Dim LastFilter As Integer
                For LastFilter = 0 To ActiveFilters.GetUpperBound(0)
                    If (ActiveFilters(LastFilter) = "") Then
                        Exit For
                    End If
                Next
                ActiveFilters(LastFilter) = dgvBudgetPriceChanges.Columns(ColumnId).Name & " = " & ComillaSimple & dgvBudgetPriceChanges.Rows(RowId).Cells(ColumnId).Value.ToString & ComillaSimple

                Dim BindFilter As String = ActiveFilters(0)
                Dim i As Integer = 1
                Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                    BindFilter += " AND " & ActiveFilters(i)
                    i += 1
                Loop
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtBudgetPriceChanges
                bsFiltery.Filter = BindFilter


                If (dgvBudgetPriceChanges.RowCount = 0) Then
                    dgvBudgetPriceChanges.DataSource = bsFiltery

                Else
                    dgvBudgetPriceChanges.DataSource = bsFiltery
                End If

            Case "Undo Last Filter"
                Dim LastFilter As Integer
                For LastFilter = 0 To ActiveFilters.GetUpperBound(0)
                    If (ActiveFilters(LastFilter) = "") Then
                        Exit For
                    End If
                Next
                If (LastFilter > 0) Then
                    ActiveFilters(LastFilter - 1) = ""

                    Dim BindFilter As String = ActiveFilters(0)
                    Dim i As Integer = 1
                    Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                        BindFilter += " AND " & ActiveFilters(i)
                        i += 1
                    Loop
                    Dim bsFiltery As New BindingSource
                    bsFiltery.DataSource = dtBudgetPriceChanges
                    bsFiltery.Filter = BindFilter
                    If (dgvBudgetPriceChanges.RowCount = 0) Then
                        dgvBudgetPriceChanges.DataSource = bsFiltery

                    Else
                        dgvBudgetPriceChanges.DataSource = bsFiltery
                    End If
                End If
            Case "Undo All Filters"
                For i = 0 To ActiveFilters.GetUpperBound(0)
                    ActiveFilters(i) = ""
                Next
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtBudgetPriceChanges
                bsFiltery.Filter = ""
                If (dgvBudgetPriceChanges.RowCount = 0) Then
                    dgvBudgetPriceChanges.DataSource = bsFiltery

                Else
                    dgvBudgetPriceChanges.DataSource = bsFiltery
                End If

        End Select
    End Sub

    Private Sub dgvBudgetPriceChanges_MouseClick(sender As Object, e As MouseEventArgs) Handles dgvBudgetPriceChanges.MouseClick
        If e.Button = MouseButtons.Right Then
            Dim menu = New System.Windows.Forms.ContextMenuStrip()
            RowId = dgvBudgetPriceChanges.HitTest(e.X, e.Y).RowIndex
            ColumnId = dgvBudgetPriceChanges.HitTest(e.X, e.Y).ColumnIndex
            If (RowId > -1) Then
                menu.Items.Add("Filter").Name = "Filter"
                menu.Items.Add("Undo Last Filter").Name = "Undo Last Filter"
                menu.Items.Add("Undo All Filters").Name = "Undo All Filters"
            End If
            menu.Show(dgvBudgetPriceChanges, e.X, e.Y)
            RemoveHandler menu.ItemClicked, AddressOf MenuClick
            AddHandler menu.ItemClicked, AddressOf MenuClick
        End If
    End Sub
    Public Function unapplyPriceSettingsOnBudget(IdBudget As String, IdBudgetPriceChanges As String, FromDate As Date, ToDate As Date, AmountToUnapply As Double) As Boolean
        ' Actualizamos los  precios que vengan de MANUAL, AGREEMENT, EDI
        Dim InsertSentence = "UPDATE BudgetPrice " _
                                & " INNER JOIN " _
                                        & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Amount), 6) AS Amount " _
                                        & " FROM BudgetPriceChanges  " _
                                        & " INNER JOIN BudgetPriceChangesApp " _
                                            & " ON BudgetPriceChangesApp.IdBudgetPriceChanges = BudgetPriceChanges.IdBudgetPriceChanges " _
                                        & " WHERE BudgetPriceChanges.IdBudgetPriceChanges = " & ComillaSimple & IdBudgetPriceChanges & ComillaSimple _
                                        & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                                & " ON Changesapp.IdBudget = BudgetPrice.IdBudget " _
                                & " AND Changesapp.IdDeftaParts = BudgetPrice.IdDeftaParts " _
                                & " AND Changesapp.Date = BudgetPrice.Date " _
                         & " SET BudgetPrice.Price = BudgetPrice.Price - " & AmountToUnapply.ToString("G6", CultureInfo.CreateSpecificCulture("en-US")) _
                         & " WHERE BudgetPrice.IdBudget = " & IdBudget _
                                 & " AND BudgetPrice.IdPriceSourceType IN ('2', '3','4') " _
                                 & " AND BudgetPrice.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                 & " AND BudgetPrice.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

        Dim newBudgetPriceChangesApp = DataBaseUpdate(InsertSentence)
        If (newBudgetPriceChangesApp = False) Then
            MsgBox("Error removed Budget price settings.", MsgBoxStyle.Critical)
            Return newBudgetPriceChangesApp
        End If
        Return True
    End Function
    Public Function DeletePriceSettingsOnBudget(IdBudgetPriceChanges As String) As Boolean
        ' Borramos los indicadores de cambio aplicados en budget
        Dim DeleteSentence = "DELETE FROM BudgetPriceChanges " _
                                & " WHERE IdBudgetPriceChanges = " & ComillaSimple & IdBudgetPriceChanges & ComillaSimple

        Dim newBudgetPriceChangesApp = DataBaseUpdate(DeleteSentence)
        If (newBudgetPriceChangesApp = False) Then
            MsgBox("Error removed Budget price settings.", MsgBoxStyle.Critical)
            Return newBudgetPriceChangesApp
        End If
        Return True
    End Function
    Public Function DeletePriceSettingsapplyOnBudget(IdBudgetPriceChanges As String, FromDate As Date, ToDate As Date) As Boolean
        ' Borramos los indicadores de cambio aplicados en budget
        Dim DeleteSentence = "DELETE FROM BudgetPriceChangesApp " _
                                & " WHERE IdBudgetPriceChanges = " & ComillaSimple & IdBudgetPriceChanges & ComillaSimple _
                                & " AND Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

        Dim newBudgetPriceChangesApp = DataBaseUpdate(DeleteSentence)
        If (newBudgetPriceChangesApp = False) Then
            MsgBox("Error removed Budget price settings apply on budget.", MsgBoxStyle.Critical)
            Return newBudgetPriceChangesApp
        End If
        Return True
    End Function

    Private Sub bttDelete_Click(sender As Object, e As EventArgs) Handles bttDelete.Click
        dgvBudgetPriceChanges.CurrentRow.Selected = True
        If MessageBox.Show("Would you like delete the price settings selected and remove its effect on budget?", "DELETE BUDGET PRICE SETTINGS", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) = vbYes Then
            If (unapplyPriceSettingsOnBudget(IdBudget,
                                                dgvBudgetPriceChanges.CurrentRow.Cells("IdBudgetPriceChanges").Value,
                                                dgvBudgetPriceChanges.CurrentRow.Cells("FromDate").Value,
                                                dgvBudgetPriceChanges.CurrentRow.Cells("ToDate").Value,
                                                dgvBudgetPriceChanges.CurrentRow.Cells("Amount").Value)) Then

                If (DeletePriceSettingsapplyOnBudget(dgvBudgetPriceChanges.CurrentRow.Cells("IdBudgetPriceChanges").Value,
                                                        dgvBudgetPriceChanges.CurrentRow.Cells("FromDate").Value,
                                                        dgvBudgetPriceChanges.CurrentRow.Cells("ToDate").Value)) Then
                    If (DeletePriceSettingsOnBudget(dgvBudgetPriceChanges.CurrentRow.Cells("IdBudgetPriceChanges").Value)) Then
                        MsgBox("Price setting and its apply to Budget was removed.", MsgBoxStyle.Information)
                        bttRefresh_Click(sender, e)
                    End If
                End If
            End If
        End If
    End Sub
    Private Function DataBaseUpdate(Sentence As String) As Boolean
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand(Sentence, con)
                    con.Open()
                    cmd.ExecuteNonQuery()
                    con.Close()
                End Using
            End Using
            Return True
        Catch ex As Exception
            MsgBox(ex.Message)
            Return False
        End Try


    End Function

    Private Sub bttAdd_Click(sender As Object, e As EventArgs) Handles bttAdd.Click
        frmCreatePriceSetting.ShowDialog()
    End Sub

    Private Sub bttApply_Click(sender As Object, e As EventArgs) Handles bttApply.Click
        Dim FromDate As Date
        Dim ToDate As Date
        Dim dtResultados As New DataTable
        Dim InsertSentence As String
        Dim IdBudgetPriceChanges As Int16
        If (dgvBudgetPriceChanges.CurrentRow IsNot Nothing) Then
            FromDate = CDate(dgvBudgetPriceChanges.CurrentRow.Cells("FromDate").Value)
            ToDate = CDate(dgvBudgetPriceChanges.CurrentRow.Cells("ToDate").Value)


            IdBudgetPriceChanges = dgvBudgetPriceChanges.CurrentRow.Cells("IdBudgetPriceChanges").Value
            Dim auxDate As Date = FromDate
            Dim HeadSentence As String = "INSERT INTO BudgetPriceChangesApp (Date, IdBudgetPriceChanges) " _
                                                    & " VALUES "
            Dim BodySentence = ""
            Do While auxDate <= ToDate
                Dim Sentence = "(" _
                                      & ComillaSimple & auxDate.ToString("yyyy/MM/dd") & ComillaSimple & Coma _
                                      & ComillaSimple & IdBudgetPriceChanges & ComillaSimple _
                                      & ")"


                If (BodySentence = "") Then
                    BodySentence = Sentence
                Else
                    BodySentence = BodySentence & "," & Sentence
                End If
                auxDate = auxDate.AddMonths(1)
            Loop

            Dim newBudgetPriceChangesApp As Boolean = DataBaseUpdate(HeadSentence & BodySentence)
            If (newBudgetPriceChangesApp = False) Then
                MsgBox("Error on  apply price changes to new scenario.", MsgBoxStyle.Critical)
            Else

                ' Actualizamos los precios en todos los cambios EDI, MANUAL, AGREEMENT
                InsertSentence = "REPLACE BudgetPrice " _
                                    & " INNER JOIN " _
                                            & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Amount), 6) AS Amount " _
                                            & " FROM BudgetPriceChanges  " _
                                            & " INNER JOIN BudgetPriceChangesApp " _
                                                & " ON BudgetPriceChangesApp.IdBudgetPriceChanges = BudgetPriceChanges.IdBudgetPriceChanges " _
                                            & " WHERE BudgetPriceChanges.IdBudgetPriceChanges = " & ComillaSimple & IdBudgetPriceChanges & ComillaSimple _
                                            & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                                    & " ON Changesapp.IdBudget = BudgetPrice.IdBudget " _
                                    & " AND Changesapp.IdDeftaParts = BudgetPrice.IdDeftaParts " _
                                    & " AND Changesapp.Date = BudgetPrice.Date " _
                             & " SET BudgetPrice.Price = BudgetPrice.Price + Changesapp.Amount " _
                             & " WHERE BudgetPrice.IdBudget = " & IdBudget _
                                     & " AND BudgetPrice.IdPriceSourceType IN ('2', '3','4') " _
                                     & " AND BudgetPrice.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                     & " AND BudgetPrice.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

                newBudgetPriceChangesApp = DataBaseUpdate(InsertSentence)
                If (newBudgetPriceChangesApp = False) Then
                    MsgBox("Error on copy apply price changes to new scenario.", MsgBoxStyle.Critical)
                Else
                    'Borramos precios que no tengan cantidad

                End If


            End If
        End If


    End Sub
End Class