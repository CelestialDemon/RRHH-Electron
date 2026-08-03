Imports System.Globalization
Imports MySql.Data.MySqlClient

Public Class FrmDeftaParts
    Dim ActiveFilters(10) As String
    Dim dtDeftaParts As New DataTable
    Dim RowId As Int16
    Dim ColumnId As Int16
    Dim conString As String = ""
    Const ComillaSimple = "'"
    Const Coma = ","
    Private Sub FrmDeftaParts_Load(sender As Object, e As EventArgs) Handles Me.Load
        get_dtDeftaParts()
    End Sub
    Private Sub get_dtDeftaParts()
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT * " _
                                                        & " FROM DeftaParts ", con)

                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)
                        dtDeftaParts.Clear()
                        sda.Fill(dtDeftaParts)
                    End Using
                End Using
            End Using
            If (dtDeftaParts.Rows.Count > 0) Then
                dgvDeftaParts.DataSource = dtDeftaParts
                FormatCells_dgvDeftaParts()
            End If
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try
    End Sub
    Private Sub dgvDeftaParts_EditingControlShowing(sender As Object, e As DataGridViewEditingControlShowingEventArgs) Handles dgvDeftaParts.EditingControlShowing
        ' Solo debemos editar la columna Price


    End Sub
    Private Sub FormatCells_dgvDeftaParts()
        dgvDeftaParts.ClipboardCopyMode = DataGridViewClipboardCopyMode.EnableWithAutoHeaderText
        For Each col As DataGridViewColumn In dgvDeftaParts.Columns
            If col.Name Like "IdDeftaParts" Or col.Name Like "CompanyCode" Or col.Name Like "CustomerPlantCode" _
                Or col.Name Like "ProductCode" Or col.Name Like "CreatedDate" Or col.Name Like "LastDeliveryDate" Then
                col.ReadOnly = True
            End If
        Next
    End Sub

    Private Sub bttSearch_Click(sender As Object, e As EventArgs) Handles bttSearch.Click

        Dim FindCell As Boolean = False

        'Mirar si el valor esta en la fila seleccionada, si esta buscar despues
        If (txtSearch.Text <> "" And dgvDeftaParts.CurrentRow IsNot Nothing) Then
            Dim InitialRow As Int16 = dgvDeftaParts.CurrentRow.Index
            'Buscamos por debajo de la fila seleccionada
            For i = InitialRow + 1 To dgvDeftaParts.RowCount - 1
                Dim Row As DataGridViewRow = dgvDeftaParts.Rows(i)
                For Each Cell As DataGridViewCell In Row.Cells
                    If Cell.Value IsNot Nothing Then
                        If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                            FindCell = True
                            dgvDeftaParts.CurrentCell = Cell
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
                    Dim Row As DataGridViewRow = dgvDeftaParts.Rows(i)
                    For Each Cell As DataGridViewCell In Row.Cells
                        If Cell.Value IsNot Nothing Then
                            If Cell.Value.ToString.ToUpper Like txtSearch.Text.ToUpper Then
                                FindCell = True
                                dgvDeftaParts.CurrentCell = Cell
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

    Private Sub dgvDeftaParts_CellFormatting(sender As Object, e As DataGridViewCellFormattingEventArgs) Handles dgvDeftaParts.CellFormatting

    End Sub

    Private Sub dgvDeftaParts_CellContentClick(sender As Object, e As DataGridViewCellEventArgs) Handles dgvDeftaParts.CellContentClick

    End Sub

    Private Sub dgvDeftaParts_MouseDown(sender As Object, e As MouseEventArgs) Handles dgvDeftaParts.MouseDown

    End Sub

    Private Sub dgvDeftaParts_MouseClick(sender As Object, e As MouseEventArgs) Handles dgvDeftaParts.MouseClick
        If e.Button = MouseButtons.Right Then
            Dim menu = New System.Windows.Forms.ContextMenuStrip()
            RowId = dgvDeftaParts.HitTest(e.X, e.Y).RowIndex
            ColumnId = dgvDeftaParts.HitTest(e.X, e.Y).ColumnIndex
            If (RowId > -1) Then
                menu.Items.Add("Filter").Name = "Filter"
                menu.Items.Add("Undo Last Filter").Name = "Undo Last Filter"
                menu.Items.Add("Undo All Filters").Name = "Undo All Filters"
            End If
            menu.Show(dgvDeftaParts, e.X, e.Y)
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
                ActiveFilters(LastFilter) = dgvDeftaParts.Columns(ColumnId).Name & " = " & ComillaSimple & dgvDeftaParts.Rows(RowId).Cells(ColumnId).Value.ToString & ComillaSimple

                Dim BindFilter As String = ActiveFilters(0)
                Dim i As Integer = 1
                Do While ActiveFilters(i) <> Nothing And i < ActiveFilters.GetUpperBound(0)
                    BindFilter += " AND " & ActiveFilters(i)
                    i += 1
                Loop
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtDeftaParts
                bsFiltery.Filter = BindFilter


                If (dgvDeftaParts.RowCount = 0) Then
                    dgvDeftaParts.DataSource = bsFiltery

                Else
                    dgvDeftaParts.DataSource = bsFiltery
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
                    bsFiltery.DataSource = dtDeftaParts
                    bsFiltery.Filter = BindFilter
                    If (dgvDeftaParts.RowCount = 0) Then
                        dgvDeftaParts.DataSource = bsFiltery

                    Else
                        dgvDeftaParts.DataSource = bsFiltery
                    End If
                End If
            Case "Undo All Filters"
                For i = 0 To ActiveFilters.GetUpperBound(0)
                    ActiveFilters(i) = ""
                Next
                Dim bsFiltery As New BindingSource
                bsFiltery.DataSource = dtDeftaParts
                bsFiltery.Filter = ""
                If (dgvDeftaParts.RowCount = 0) Then
                    dgvDeftaParts.DataSource = bsFiltery

                Else
                    dgvDeftaParts.DataSource = bsFiltery
                End If

        End Select
    End Sub


    Private Sub dgvDeftaParts_CellValueChanged(sender As Object, e As DataGridViewCellEventArgs) Handles dgvDeftaParts.CellValueChanged
        Dim InsertSentence = "UPDATE DeftaParts " _
                                & " SET  " & dgvDeftaParts.Columns(e.ColumnIndex).Name.ToString & " =  " & ComillaSimple & dgvDeftaParts.Rows(e.RowIndex).Cells(e.ColumnIndex).Value & ComillaSimple _
                            & " WHERE IdDeftaParts = " & ComillaSimple & dgvDeftaParts.Rows(e.RowIndex).Cells("IdDeftaParts").Value & ComillaSimple

        Dim RecordUpdated = DataBaseUpdate(InsertSentence)
        If (Not RecordUpdated) Then
            MsgBox("Error on update Defta Parts", MsgBoxStyle.Critical)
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

    Private Sub bttAddDeftaParts_Click(sender As Object, e As EventArgs) Handles bttAddDeftaParts.Click
        frmCreateDeftaParts.ShowDialog()
    End Sub

    Private Sub bttApply_Click(sender As Object, e As EventArgs) Handles bttApply.Click
        If dgvDeftaParts.CurrentRow.Index <> -1 Then
            Dim IdBudget As String
            Dim OverWrite As Boolean = False
            Dim CancelAdd As Boolean = False

            FrmDeftaPartsApply.txtPosition.Text = "[" & dgvDeftaParts("ProductCode", dgvDeftaParts.CurrentRow.Index).Value.ToString() & "]  " _
                                                & "[" & dgvDeftaParts("ProductName", dgvDeftaParts.CurrentRow.Index).Value.ToString() & "] "


            Dim result As DialogResult = FrmDeftaPartsApply.ShowDialog()
            If result = DialogResult.OK Then
                ' El formulario se cerró con OK, ahora recoge el dato devuelto

                IdBudget = FrmDeftaPartsApply.cbBudgetScenarios.SelectedItem
                IdBudget = IdBudget.Substring(0, InStr(IdBudget, " ") - 1)
                If MsgBox("Do you like apply the selected Defta Part on the budget " & FrmDeftaPartsApply.cbBudgetScenarios.SelectedItem & " ?", MsgBoxStyle.OkCancel) = MsgBoxResult.Ok Then
                    If (ApplyNewDeftaPart(IdBudget)) Then
                        MsgBox("Defta Part is now on scenario", MsgBoxStyle.Information)
                    End If
                End If
            End If
        End If


    End Sub
    Private Function ApplyNewDeftaPart(IdBudget As String) As Boolean

        Dim InsertSentence As String

        Dim dtResultado As New DataTable
        Try
            Using con As New MySqlConnection(conString)
                Using cmd As New MySqlCommand("SELECT IdDeftaParts, CompanyCode, CustomerPlantCode, CustomerPlantName, ProductCode, ProductName FROM  DeftaParts " _
                                            & " WHERE IdDeftaParts IN ( " _
                                                 & " SELECT IdDeftaParts FROM `BudgetPrice` WHERE IdBudget = " & IdBudget & " AND IdDeftaParts = " & ComillaSimple & dgvDeftaParts.Rows(dgvDeftaParts.CurrentCell.RowIndex).Cells("IdDeftaParts").Value & ComillaSimple _
                                                 & " UNION  " _
                                                 & " SELECT IdDeftaParts FROM `BudgetQty` where IdBudget = " & IdBudget & " AND IdDeftaParts = " & ComillaSimple & dgvDeftaParts.Rows(dgvDeftaParts.CurrentCell.RowIndex).Cells("IdDeftaParts").Value & ComillaSimple & ")", con)
                    cmd.CommandType = CommandType.Text
                    Using sda As New MySqlDataAdapter(cmd)

                        sda.Fill(dtResultado)
                    End Using
                End Using
            End Using
        Catch ex As Exception
            MsgBox(ex.Message, MessageBoxIcon.Error)
        End Try

        If (dtResultado.Rows.Count = 0) Then
            InsertSentence = "INSERT INTO BudgetQty (IdBudget, IdDeftaParts, Date, Qty, IdQtySourceType) VALUES ( " _
                                & ComillaSimple & IdBudget & ComillaSimple & Coma _
                                & ComillaSimple & dgvDeftaParts.Rows(dgvDeftaParts.CurrentCell.RowIndex).Cells("IdDeftaParts").Value & ComillaSimple & Coma _
                                & ComillaSimple & Today().ToString("yyyy/MM/01") & ComillaSimple & Coma _
                                & ComillaSimple & "0" & ComillaSimple & Coma _
                                & ComillaSimple & "2" & ComillaSimple _
                                & " )"

            ApplyNewDeftaPart = DataBaseUpdate(InsertSentence)
            If (ApplyNewDeftaPart = False) Then
                MsgBox("Error introduce Defta parts on scenario .", MsgBoxStyle.Critical)
                Return ApplyNewDeftaPart
            End If

            InsertSentence = "INSERT INTO BudgetPrice (IdBudget, IdDeftaParts, Date, Price, IdPriceSourceType) VALUES ( " _
                                & ComillaSimple & IdBudget & ComillaSimple & Coma _
                                & ComillaSimple & dgvDeftaParts.Rows(dgvDeftaParts.CurrentCell.RowIndex).Cells("IdDeftaParts").Value & ComillaSimple & Coma _
                                & ComillaSimple & Today().ToString("yyyy/MM/01") & ComillaSimple & Coma _
                                & ComillaSimple & "0" & ComillaSimple & Coma _
                                & ComillaSimple & "2" & ComillaSimple _
                                & " )"

            ApplyNewDeftaPart = DataBaseUpdate(InsertSentence)
            If (ApplyNewDeftaPart = False) Then
                MsgBox("Error introduce Defta parts on scenario .", MsgBoxStyle.Critical)
                Return ApplyNewDeftaPart
            End If
        Else
            MsgBox("Defta parts exist on the selected scenario. Check it.", MsgBoxStyle.Critical)
            Return False
        End If
        Return True
    End Function
End Class