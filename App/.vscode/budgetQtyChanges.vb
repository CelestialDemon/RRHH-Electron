Imports System.Globalization
Imports MySql.Data.MySqlClient
Imports Mysqlx.XDevAPI.Relational
Imports Org.BouncyCastle.Asn1.Cmp

Public Class FrmBudgetQtyChanges
    Const ComillaSimple = "'"
    Dim ActiveFilters(10) As String
    Dim RowId As Int16
    Dim ColumnId As Int16
    Dim dtBudgetQtyChanges As New DataTable
    Dim dtBudgetScenarios As New DataTable
    Dim ValueOriginal As Double
    Dim IdBudget As String
    Dim OldBudgetScenarioIndex As Integer
    Dim conString As String = ""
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
    Private Sub FrmBudgetQtyChanges_Load(sender As Object, e As EventArgs) Handles Me.Load
        LoadBudgetScenarios()
    End Sub
    Private Sub get_dtBudgetQtyChanges(IdBudget As String)
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT BudgetQtyChanges.IdBudgetQtyChanges, BudgetQtyChanges.IdDeftaParts AS IdDeftaParts, CompanyCode, CustomerPlantCode, CustomerPlantName, ProductCode, ProductName, " _
                                                        & "CustomerProductCode, BudgetQtyChanges.IdQtyChangesType AS IdQtyChangesType , Type, FromDate, ToDate, Value, Notes " _
                                                & " FROM BudgetQtyChanges " _
                                                & " INNER JOIN DeftaParts " _
                                                        & " ON DeftaParts.IdDeftaParts = BudgetQtyChanges.IdDeftaParts " _
                                                & " INNER JOIN QtyChangesType " _
                                                        & " ON QtyChangesType.IdQtyChangesType = BudgetQtyChanges.IdQtyChangesType " _
                                                & " WHERE BudgetQtyChanges.IdBudget = " & IdBudget, con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtBudgetQtyChanges.Clear()
                        sda.Fill(dtBudgetQtyChanges)
                    End Using
                End Using
            End Using
            If (dtBudgetQtyChanges.Rows.Count > 0) Then
                dgvBudgetQtyChanges.DataSource = dtBudgetQtyChanges
                FormatCells_dgvBudgetQtyChanges()
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub FormatCells_dgvBudgetQtyChanges()
        dgvBudgetQtyChanges.ClipboardCopyMode = DataGridViewClipboardCopyMode.EnableWithAutoHeaderText
        For Each col As DataGridViewColumn In dgvBudgetQtyChanges.Columns
            If col.Name Like "*Value*" Then
                col.DefaultCellStyle.Format = "N2"
                col.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight
            End If
            If Not col.Name Like "*Value*" And Not col.Name Like "*Notes*" Then
                col.ReadOnly = True
            End If
            If col.Name Like "*IdBudgetQtyChanges*" Then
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
    Private Sub dgvPriceChanges_EditingControlShowing(sender As Object, e As DataGridViewEditingControlShowingEventArgs) Handles dgvBudgetQtyChanges.EditingControlShowing
        ' Solo debemos editar la columna Price
        If dgvBudgetQtyChanges.CurrentCell.ColumnIndex = dgvBudgetQtyChanges.Columns("Value").Index Then
            'Vinculamos un nuevo campo de texto donde podremos controlar las teclas pulsadas para eviatar errores
            Dim NumericTextBox As System.Windows.Forms.TextBox = TryCast(e.Control, System.Windows.Forms.TextBox)

            If NumericTextBox IsNot Nothing Then
                ' Quitamos el Handles primero para evitar duplidados
                RemoveHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
                AddHandler NumericTextBox.KeyPress, AddressOf NumericTextBox_Keypress
            End If

        End If
        If dgvBudgetQtyChanges.CurrentCell.ColumnIndex = dgvBudgetQtyChanges.Columns("FromDate").Index Or
            dgvBudgetQtyChanges.CurrentCell.ColumnIndex = dgvBudgetQtyChanges.Columns("ToDate").Index Then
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

        Dim InitialRow As Int16
        'Mirar si el valor esta en la fila seleccionada, si esta buscar despues
        If (txtSearch.Text <> "" And dgvBudgetQtyChanges.RowCount > 0) Then
            If (dgvBudgetQtyChanges.CurrentRow IsNot Nothing) Then
                InitialRow = dgvBudgetQtyChanges.CurrentRow.Index
            Else
                InitialRow = 0
                'Buscamos por debajo de la fila seleccionada
            End If
            For i = InitialRow + 1 To dgvBudgetQtyChanges.RowCount - 1
                Dim Row As DataGridViewRow = dgvBudgetQtyChanges.Rows(i)
                For Each Cell As DataGridViewCell In Row.Cells
                    If Cell.Value IsNot Nothing Then
                        If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                            FindCell = True
                            dgvBudgetQtyChanges.CurrentCell = Cell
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
                    Dim Row As DataGridViewRow = dgvBudgetQtyChanges.Rows(i)
                    For Each Cell As DataGridViewCell In Row.Cells
                        If Cell.Value IsNot Nothing Then
                            If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                                FindCell = True
                                dgvBudgetQtyChanges.CurrentCell = Cell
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

    Private Sub dgvPriceChanges_CellFormatting(sender As Object, e As DataGridViewCellFormattingEventArgs) Handles dgvBudgetQtyChanges.CellFormatting
        If e.RowIndex >= 0 AndAlso e.Value IsNot Nothing Then
            ' Formato para una columna específica por nombre
            If dgvBudgetQtyChanges.Columns(e.ColumnIndex).Name = "IdQtyChangesType" And e.Value IsNot DBNull.Value Then
                Select Case dgvBudgetQtyChanges.Rows(e.RowIndex).Cells("IdQtyChangesType").Value
                    Case 1 'COEF
                        dgvBudgetQtyChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.CornflowerBlue
                    Case 2 ' Ponderation
                        dgvBudgetQtyChanges.Rows(e.RowIndex).Cells("Type").Style.BackColor = Color.OrangeRed
                End Select
            End If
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
                    dgvBudgetQtyChanges.ReadOnly = False
                Case "CLOSE"
                    lblStatus.ForeColor = Color.Red
                    bttAdd.Enabled = False
                    bttDelete.Enabled = False
                    dgvBudgetQtyChanges.ReadOnly = True
                Case Else

            End Select
        End If
    End Sub
    Private Sub cbBudgetScenarios_SelectedIndexChanged(sender As Object, e As EventArgs) Handles cbBudgetScenarios.SelectedIndexChanged
        Dim Answer As Int16
        If dtBudgetQtyChanges.Rows.Count > 0 Or dtBudgetQtyChanges.Rows.Count > 0 Then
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
        ActivateControls(IdBudget)
        get_dtBudgetQtyChanges(IdBudget)

        If (dtBudgetQtyChanges.Rows.Count > 0) Then
            dgvBudgetQtyChanges.DataSource = dtBudgetQtyChanges
        End If
    End Sub

    Private Sub bttRefresh_Click(sender As Object, e As EventArgs) Handles bttRefresh.Click
        If (cbBudgetScenarios.SelectedIndex <> -1) Then
            Dim ActiveCell = dgvBudgetQtyChanges.CurrentCell.RowIndex
            cbBudgetScenarios_SelectedIndexChanged(sender, e)
            dgvBudgetQtyChanges.CurrentCell = dgvBudgetQtyChanges.Rows(ActiveCell).Cells("ProductCode")
        End If
    End Sub

    Private Sub bttAdd_Click(sender As Object, e As EventArgs) Handles bttAdd.Click
        frmCreateQuantitySetting.ShowDialog()
    End Sub

    Private Sub dgvBudgetQtyChanges_MouseClick(sender As Object, e As MouseEventArgs) Handles dgvBudgetQtyChanges.MouseClick
        If e.Button = MouseButtons.Right Then
            Dim menu = New System.Windows.Forms.ContextMenuStrip()
            RowId = dgvBudgetQtyChanges.HitTest(e.X, e.Y).RowIndex
            ColumnId = dgvBudgetQtyChanges.HitTest(e.X, e.Y).ColumnIndex
            If (RowId > -1) Then
                menu.Items.Add("Filter").Name = "Filter"
                menu.Items.Add("Undo Last Filter").Name = "Undo Last Filter"
                menu.Items.Add("Undo All Filters").Name = "Undo All Filters"
            End If
            menu.Show(dgvBudgetQtyChanges, e.X, e.Y)
            RemoveHandler menu.ItemClicked, AddressOf MenuClick
            AddHandler menu.ItemClicked, AddressOf MenuClick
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
                ActiveFilters(LastFilter) = dgvBudgetQtyChanges.Columns(ColumnId).Name & " = " & ComillaSimple & dgvBudgetQtyChanges.Rows(RowId).Cells(ColumnId).Value.ToString & ComillaSimple

                Dim BindFilter As String = ActiveFilters(0)
                Dim i As Integer = 1
                Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                    BindFilter += " AND " & ActiveFilters(i)
                    i += 1
                Loop
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtBudgetQtyChanges
                bsFiltery.Filter = BindFilter


                If (dgvBudgetQtyChanges.RowCount = 0) Then
                    dgvBudgetQtyChanges.DataSource = bsFiltery

                Else
                    dgvBudgetQtyChanges.DataSource = bsFiltery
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
                    bsFiltery.DataSource = dtBudgetQtyChanges
                    bsFiltery.Filter = BindFilter
                    If (dgvBudgetQtyChanges.RowCount = 0) Then
                        dgvBudgetQtyChanges.DataSource = bsFiltery

                    Else
                        dgvBudgetQtyChanges.DataSource = bsFiltery
                    End If
                End If
            Case "Undo All Filters"
                For i = 0 To ActiveFilters.GetUpperBound(0)
                    ActiveFilters(i) = ""
                Next
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtBudgetQtyChanges
                bsFiltery.Filter = ""
                If (dgvBudgetQtyChanges.RowCount = 0) Then
                    dgvBudgetQtyChanges.DataSource = bsFiltery

                Else
                    dgvBudgetQtyChanges.DataSource = bsFiltery
                End If

        End Select
    End Sub

    Private Sub bttDelete_Click(sender As Object, e As EventArgs) Handles bttDelete.Click
        dgvBudgetQtyChanges.CurrentRow.Selected = True
        If MessageBox.Show("Would you like delete the budget quantity settings selected and remove its effect on budget?", "DELETE BUDGET QUANTITY SETTINGS", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) = vbYes Then
            If (unapplyQuantitySettingsOnBudget(IdBudget,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("IdBudgetQtyChanges").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("FromDate").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("ToDate").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("Value").Value)) Then

                If (DeleteQuantitySettingsapplyOnBudget(dgvBudgetQtyChanges.CurrentRow.Cells("IdBudgetQtyChanges").Value,
                                                        dgvBudgetQtyChanges.CurrentRow.Cells("FromDate").Value,
                                                        dgvBudgetQtyChanges.CurrentRow.Cells("ToDate").Value)) Then
                    If (DeleteQuantitySettingsOnBudget(dgvBudgetQtyChanges.CurrentRow.Cells("IdBudgetQtyChanges").Value)) Then
                        MsgBox("Quantity setting and its apply to Budget was removed.", MsgBoxStyle.Information)
                        bttRefresh_Click(sender, e)
                    End If
                End If
            End If
        End If

    End Sub

    Private Sub dgvBudgetQtyChanges_CellValueChanged(sender As Object, e As DataGridViewCellEventArgs) Handles dgvBudgetQtyChanges.CellValueChanged
        ' Si el cambio se hace en el campo Notas lo almacenamos directamente
        If (dgvBudgetQtyChanges.Columns(e.ColumnIndex).Name.ToString <> "Value") Then
            Dim UpdateSentence = "UPDATE BudgetQtyChanges " _
                                & " SET  " & dgvBudgetQtyChanges.Columns(e.ColumnIndex).Name.ToString & " =  " & ComillaSimple & dgvBudgetQtyChanges.Rows(e.RowIndex).Cells(e.ColumnIndex).Value & ComillaSimple _
                            & " WHERE IdBudgetQtyChanges = " & ComillaSimple & dgvBudgetQtyChanges.Rows(e.RowIndex).Cells("IdBudgetQtyChanges").Value & ComillaSimple

            Dim RecordUpdated = DataBaseUpdate(UpdateSentence)
            If (Not RecordUpdated) Then
                MsgBox("Error on update Budget quantity settings", MsgBoxStyle.Critical)
            End If
        End If
        'Si el cambio es en el valor, primero debemos desaplicar el valor existente y aplicar el valor nuevo
        If (dgvBudgetQtyChanges.Columns(e.ColumnIndex).Name.ToString = "Value") Then
            dgvBudgetQtyChanges.CurrentRow.Selected = True
            If MessageBox.Show("Would you like change for the budget quantity settings selected the value " & ValueOriginal & " for the value " & dgvBudgetQtyChanges.Rows(e.RowIndex).Cells(e.ColumnIndex).Value & " ?",
                                "MODIFY BUDGET QUANTITY SETTINGS",
                                MessageBoxButtons.YesNo, MessageBoxIcon.Warning) = vbYes Then
                If (unapplyQuantitySettingsOnBudget(IdBudget,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("IdBudgetQtyChanges").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("FromDate").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("ToDate").Value,
                                                ValueOriginal)) Then

                    If (applyQuantitySettingsOnBudget(IdBudget,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("IdBudgetQtyChanges").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("FromDate").Value,
                                                dgvBudgetQtyChanges.CurrentRow.Cells("ToDate").Value,
                                                dgvBudgetQtyChanges.Rows(e.RowIndex).Cells(e.ColumnIndex).Value)) Then
                        Dim UpdateSentence = "UPDATE BudgetQtyChanges " _
                                & " SET  " & dgvBudgetQtyChanges.Columns(e.ColumnIndex).Name.ToString & " =  " & ComillaSimple & dgvBudgetQtyChanges.Rows(e.RowIndex).Cells(e.ColumnIndex).Value & ComillaSimple _
                            & " WHERE IdBudgetQtyChanges = " & ComillaSimple & dgvBudgetQtyChanges.Rows(e.RowIndex).Cells("IdBudgetQtyChanges").Value & ComillaSimple

                        Dim RecordUpdated = DataBaseUpdate(UpdateSentence)
                        If (Not RecordUpdated) Then
                            MsgBox("Error on update Budget quantity settings", MsgBoxStyle.Critical)
                        End If
                        MsgBox("Quantity setting modification apply.", MsgBoxStyle.Information)
                    End If
                End If
            Else
                cbBudgetScenarios_SelectedIndexChanged(sender, e)
            End If
        End If

    End Sub

    Private Sub dgvBudgetQtyChanges_CellBeginEdit(sender As Object, e As DataGridViewCellCancelEventArgs) Handles dgvBudgetQtyChanges.CellBeginEdit
        ValueOriginal = CDbl(dgvBudgetQtyChanges.Rows(e.RowIndex).Cells("Value").Value).ToString("N3")
    End Sub

    Public Function DeleteQuantitySettingsOnBudget(IdBudgetQtyChanges As String) As Boolean
        ' Borramos los indicadores de cambio aplicados en budget
        Dim DeleteSentence = "DELETE FROM BudgetQtyChanges " _
                                & " WHERE IdBudgetQtyChanges = " & ComillaSimple & IdBudgetQtyChanges & ComillaSimple

        Dim newBudgetQtyChangesApp = DataBaseUpdate(DeleteSentence)
        If (newBudgetQtyChangesApp = False) Then
            MsgBox("Error removed Budget quantity settings.", MsgBoxStyle.Critical)
            Return newBudgetQtyChangesApp
        End If
        Return True
    End Function
    Public Function DeleteQuantitySettingsapplyOnBudget(IdBudgetQtyChanges As String, FromDate As Date, ToDate As Date) As Boolean
        ' Borramos los indicadores de cambio aplicados en budget
        Dim DeleteSentence = "DELETE FROM BudgetQtyChangesApp " _
                                & " WHERE IdBudgetQtyChanges = " & ComillaSimple & IdBudgetQtyChanges & ComillaSimple _
                                & " AND Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                & " AND Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

        Dim newBudgetQtyChangesApp = DataBaseUpdate(DeleteSentence)
        If (newBudgetQtyChangesApp = False) Then
            MsgBox("Error removed Budget quantity settings apply on budget.", MsgBoxStyle.Critical)
            Return newBudgetQtyChangesApp
        End If
        Return True
    End Function
    Public Function unapplyQuantitySettingsOnBudget(IdBudget As String, IdBudgetQtyChanges As String, FromDate As Date, ToDate As Date, valueToUnapply As Double) As Boolean
        ' Actualizamos las cantidades en todos los cambios MANUALES, IHS, RSA, STELLANTIS
        Dim InsertSentence = "UPDATE BudgetQty " _
                                & " INNER JOIN " _
                                        & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                        & " FROM BudgetQtyChanges  " _
                                        & " INNER JOIN BudgetQtyChangesApp " _
                                            & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                        & " WHERE BudgetQtyChanges.IdBudgetQtyChanges = " & ComillaSimple & IdBudgetQtyChanges & ComillaSimple _
                                        & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                                & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                                & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                                & " AND Changesapp.Date = BudgetQty.Date " _
                         & " SET BudgetQty.Qty = BudgetQty.Qty / " & valueToUnapply.ToString("G3", CultureInfo.CreateSpecificCulture("en-US")) _
                         & " WHERE BudgetQty.IdBudget = " & IdBudget _
                                 & " AND BudgetQty.IdQtySourceType IN ('2', '3','4','5') " _
                                 & " AND BudgetQty.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                 & " AND BudgetQty.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

        Dim newBudgetQtyChangesApp = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyChangesApp = False) Then
            MsgBox("Error removed Budget quantity settings.", MsgBoxStyle.Critical)
            Return newBudgetQtyChangesApp
        End If
        Return True
    End Function
    Public Function applyQuantitySettingsOnBudget(IdBudget As String, IdBudgetQtyChanges As String, FromDate As Date, ToDate As Date, valueToUnapply As Double) As Boolean
        ' Actualizamos las cantidades en todos los cambios MANUALES, IHS, RSA, STELLANTIS
        Dim InsertSentence = "UPDATE BudgetQty " _
                                & " INNER JOIN " _
                                        & " (SELECT IdBudget, IdDeftaParts, Date, ROUND(sum(Value), 4) AS Value " _
                                        & " FROM BudgetQtyChanges  " _
                                        & " INNER JOIN BudgetQtyChangesApp " _
                                            & " ON BudgetQtyChangesApp.IdBudgetQtyChanges = BudgetQtyChanges.IdBudgetQtyChanges " _
                                        & " WHERE BudgetQtyChanges.IdBudgetQtyChanges = " & ComillaSimple & IdBudgetQtyChanges & ComillaSimple _
                                        & " GROUP BY IdBudget, IdDeftaParts, Date)  Changesapp " _
                                & " ON Changesapp.IdBudget = BudgetQty.IdBudget " _
                                & " AND Changesapp.IdDeftaParts = BudgetQty.IdDeftaParts " _
                                & " AND Changesapp.Date = BudgetQty.Date " _
                         & " SET BudgetQty.Qty = BudgetQty.Qty * " & valueToUnapply.ToString("G3", CultureInfo.CreateSpecificCulture("en-US")) _
                         & " WHERE BudgetQty.IdBudget = " & IdBudget _
                                 & " AND BudgetQty.IdQtySourceType IN ('2', '3','4','5') " _
                                 & " AND BudgetQty.Date >= " & ComillaSimple & FromDate.ToString("yyyy-MM-dd") & ComillaSimple _
                                 & " AND BudgetQty.Date <= " & ComillaSimple & ToDate.ToString("yyyy-MM-dd") & ComillaSimple

        Dim newBudgetQtyChangesApp = DataBaseUpdate(InsertSentence)
        If (newBudgetQtyChangesApp = False) Then
            MsgBox("Error removed Budget quantity settings.", MsgBoxStyle.Critical)
            Return newBudgetQtyChangesApp
        End If
        Return True
    End Function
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
End Class